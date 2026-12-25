// constants
import { HOME_DIR, type FsNode } from "@constant/fileSystem";
import { HOST } from "@constant/ITerm";

export type LsEntry = { name: string; dir: boolean; size: number };
export type Output =
  | { type: "text"; text: string }
  | { type: "ls"; entries: LsEntry[]; long: boolean; one: boolean };

export interface ShellState {
  fs: FsNode;
  cwd: string;
  prevCwd: string;
}

const HELP = [
  "ls [-al1] [경로]   cd [경로]   pwd   cat 파일",
  "mkdir [-p]   touch   rm [-rf]   rmdir   cp [-r]   mv",
  "echo 내용 [> 파일 | >> 파일]   history   whoami   date",
  "clear   code .   exit   reset(파일 초기화)",
].join("\n");

const FLAGS: Record<string, string> = {
  ls: "al1",
  mkdir: "p",
  rm: "rRf",
  cp: "rR",
};

export const toDisplayPath = (path: string) =>
  path === HOME_DIR || path.startsWith(`${HOME_DIR}/`)
    ? `~${path.slice(HOME_DIR.length)}`
    : path;

export const resolvePath = (input: string, cwd: string) => {
  let path = input;
  if (path === "~" || path.startsWith("~/")) path = HOME_DIR + path.slice(1);
  else if (!path.startsWith("/")) path = `${cwd}/${path}`;

  const parts: string[] = [];
  path.split("/").forEach((part) => {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  });
  return `/${parts.join("/")}`;
};

const has = (obj: object, key: string) =>
  Object.prototype.hasOwnProperty.call(obj, key);

export const lookup = (root: FsNode, path: string): FsNode | undefined => {
  let node: FsNode | undefined = root;
  path
    .split("/")
    .filter(Boolean)
    .forEach((part) => {
      node =
        node?.type === "dir" && has(node.children, part)
          ? node.children[part]
          : undefined;
    });
  return node;
};

// path의 부모 디렉터리 목록과 이름
const locate = (root: FsNode, path: string) => {
  const cut = path.lastIndexOf("/");
  const name = path.slice(cut + 1);
  const parent = lookup(root, path.slice(0, cut) || "/");
  const siblings =
    parent?.type === "dir" && name && name !== "__proto__"
      ? parent.children
      : undefined;
  return { name, siblings };
};

// 따옴표와 리다이렉션(>, >>) 처리
const tokenize = (input: string) => {
  const tokens: { value: string; op: boolean }[] = [];
  const re = /(>>?)|((?:"[^"]*"|'[^']*'|[^\s>"'])+)|(["'])/g;
  let match = re.exec(input);
  while (match) {
    if (match[3]) return null;
    tokens.push(
      match[1]
        ? { value: match[1], op: true }
        : {
            value: match[2].replace(/"([^"]*)"|'([^']*)'/g, "$1$2"),
            op: false,
          }
    );
    match = re.exec(input);
  }
  return tokens;
};

export function runCommand(
  input: string,
  state: ShellState,
  history: string[]
): { state: ShellState; output: Output[] } {
  const fs: FsNode = JSON.parse(JSON.stringify(state.fs));
  let { cwd, prevCwd } = state;
  const out: Output[] = [];
  const errors: Output[] = [];

  const print = (text: string) => out.push({ type: "text", text });
  const fail = (text: string) => errors.push({ type: "text", text });
  const done = () => ({
    state: { fs, cwd, prevCwd },
    output: [...errors, ...out],
  });

  const tokens = tokenize(input);
  if (!tokens) {
    fail("zsh: unmatched quote");
    return done();
  }

  // 리다이렉션 분리
  let redirect: { op: string; target: string } | undefined;
  const words: string[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    if (!tokens[i].op) words.push(tokens[i].value);
    else if (tokens[i + 1] && !tokens[i + 1].op) {
      redirect = { op: tokens[i].value, target: tokens[i + 1].value };
      i += 1;
    } else {
      fail("zsh: parse error near `>'");
      return done();
    }
  }

  const [cmd = "", ...rest] = words;
  let flags = "";
  const args: string[] = [];
  rest.forEach((word) => {
    if (has(FLAGS, cmd) && word.length > 1 && word.startsWith("-"))
      flags += word.slice(1);
    else args.push(word);
  });

  const badFlag = flags.split("").find((f) => !FLAGS[cmd].includes(f));
  if (badFlag) {
    fail(`${cmd}: illegal option -- ${badFlag}`);
    return done();
  }

  const abs = (path: string) => resolvePath(path, cwd);
  const containsCwd = (path: string) =>
    path === "/" || cwd === path || cwd.startsWith(`${path}/`);
  const needArgs = (count: number) => {
    if (args.length >= count) return true;
    fail(`${cmd}: missing operand`);
    return false;
  };

  switch (cmd) {
    case "":
    case "code":
      break;

    case "help":
      print(HELP);
      break;

    case "pwd":
      print(cwd);
      break;

    case "whoami":
      print(HOST);
      break;

    case "date":
      print(new Date().toString());
      break;

    case "history":
      print(history.map((h, i) => `${i + 1}  ${h}`).join("\n"));
      break;

    case "echo":
      print(args.join(" "));
      break;

    case "cd": {
      const target = args[0] ?? "~";
      const next = target === "-" ? prevCwd : abs(target);
      const node = lookup(fs, next);
      if (!node) fail(`cd: no such file or directory: ${target}`);
      else if (node.type !== "dir") fail(`cd: not a directory: ${target}`);
      else {
        if (target === "-") print(toDisplayPath(next));
        prevCwd = cwd;
        cwd = next;
      }
      break;
    }

    case "ls": {
      const long = flags.includes("l");
      const one = flags.includes("1");
      const toEntry = (name: string, node: FsNode): LsEntry => ({
        name,
        dir: node.type === "dir",
        size: node.type === "file" ? node.content.length : 0,
      });
      const files: LsEntry[] = [];
      const dirs: { label: string; entries: LsEntry[] }[] = [];

      (args.length ? args : ["."]).forEach((arg) => {
        const node = lookup(fs, abs(arg));
        if (!node) fail(`ls: ${arg}: No such file or directory`);
        else if (node.type === "file") files.push(toEntry(arg, node));
        else {
          const entries = Object.keys(node.children)
            .filter((name) => flags.includes("a") || !name.startsWith("."))
            .sort((a, b) => a.localeCompare(b))
            .map((name) => toEntry(name, node.children[name]));
          if (flags.includes("a")) {
            entries.unshift(toEntry(".", node), toEntry("..", node));
          }
          dirs.push({ label: arg, entries });
        }
      });

      if (files.length) out.push({ type: "ls", entries: files, long, one });
      dirs.forEach(({ label, entries }) => {
        if (args.length > 1) print(`${label}:`);
        out.push({ type: "ls", entries, long, one });
      });
      break;
    }

    case "cat":
      if (!needArgs(1)) break;
      args.forEach((arg) => {
        const node = lookup(fs, abs(arg));
        if (!node) fail(`cat: ${arg}: No such file or directory`);
        else if (node.type === "dir") fail(`cat: ${arg}: Is a directory`);
        else if (node.content) print(node.content.replace(/\n$/, ""));
      });
      break;

    case "mkdir":
      if (!needArgs(1)) break;
      args.forEach((arg) => {
        const target = abs(arg);
        const parts = target.split("/").filter(Boolean);
        // -p면 상위 디렉터리부터 차례로 생성
        const paths = flags.includes("p")
          ? parts.map((_, i) => `/${parts.slice(0, i + 1).join("/")}`)
          : [target];

        paths.forEach((path) => {
          const node = lookup(fs, path);
          if (node) {
            if (!flags.includes("p") || node.type !== "dir")
              fail(`mkdir: ${arg}: File exists`);
            return;
          }
          const { name, siblings } = locate(fs, path);
          if (!siblings) fail(`mkdir: ${arg}: No such file or directory`);
          else siblings[name] = { type: "dir", children: {} };
        });
      });
      break;

    case "touch":
      if (!needArgs(1)) break;
      args.forEach((arg) => {
        if (lookup(fs, abs(arg))) return;
        const { name, siblings } = locate(fs, abs(arg));
        if (!siblings) fail(`touch: ${arg}: No such file or directory`);
        else siblings[name] = { type: "file", content: "" };
      });
      break;

    case "rm":
    case "rmdir":
      if (!needArgs(1)) break;
      args.forEach((arg) => {
        const target = abs(arg);
        const node = lookup(fs, target);
        const { name, siblings } = locate(fs, target);

        if (!node || (!siblings && target !== "/")) {
          if (!flags.includes("f"))
            fail(`${cmd}: ${arg}: No such file or directory`);
        } else if (cmd === "rmdir" && node.type !== "dir") {
          fail(`rmdir: ${arg}: Not a directory`);
        } else if (cmd === "rm" && node.type === "dir" && !/r/i.test(flags)) {
          fail(`rm: ${arg}: is a directory`);
        } else if (containsCwd(target) || !siblings) {
          fail(`${cmd}: ${arg}: 현재 위치를 포함한 경로는 삭제할 수 없어요`);
        } else if (
          cmd === "rmdir" &&
          node.type === "dir" &&
          Object.keys(node.children).length
        ) {
          fail(`rmdir: ${arg}: Directory not empty`);
        } else delete siblings[name];
      });
      break;

    case "cp":
    case "mv": {
      if (!needArgs(2)) break;
      const sources = args.slice(0, -1);
      const last = args[args.length - 1];
      const dest = abs(last);
      const destIsDir = lookup(fs, dest)?.type === "dir";
      if (sources.length > 1 && !destIsDir) {
        fail(`${cmd}: ${last}: Not a directory`);
        break;
      }

      sources.forEach((arg) => {
        const from = abs(arg);
        const node = lookup(fs, from);
        if (!node) {
          fail(`${cmd}: ${arg}: No such file or directory`);
          return;
        }
        const base = from.slice(from.lastIndexOf("/") + 1);
        const to = destIsDir ? resolvePath(base, dest) : dest;
        const existing = lookup(fs, to);
        const { name, siblings } = locate(fs, to);

        if (cmd === "cp" && node.type === "dir" && !/r/i.test(flags))
          fail(`cp: ${arg} is a directory (not copied).`);
        else if (cmd === "mv" && containsCwd(from))
          fail(`mv: ${arg}: 현재 위치를 포함한 경로는 옮길 수 없어요`);
        else if (to === from || to.startsWith(`${from}/`))
          fail(`${cmd}: ${arg}: 자기 자신 안으로는 보낼 수 없어요`);
        else if (!siblings)
          fail(`${cmd}: ${last}: No such file or directory`);
        else if (existing && (existing.type === "dir" || node.type === "dir"))
          fail(`${cmd}: ${toDisplayPath(to)}: File exists`);
        else {
          siblings[name] = JSON.parse(JSON.stringify(node));
          if (cmd === "mv") {
            const source = locate(fs, from);
            if (source.siblings) delete source.siblings[source.name];
          }
        }
      });
      break;
    }

    default:
      fail(`zsh: command not found: ${cmd}`);
  }

  // 출력 결과를 파일에 저장
  if (redirect) {
    const text = out
      .map((o) =>
        o.type === "text" ? o.text : o.entries.map((e) => e.name).join("\n")
      )
      .map((line) => `${line}\n`)
      .join("");
    out.length = 0;

    const target = abs(redirect.target);
    const node = lookup(fs, target);
    const { name, siblings } = locate(fs, target);
    if (node?.type === "dir") fail(`zsh: is a directory: ${redirect.target}`);
    else if (!siblings)
      fail(`zsh: no such file or directory: ${redirect.target}`);
    else {
      const prevContent =
        redirect.op === ">>" && node?.type === "file" ? node.content : "";
      siblings[name] = { type: "file", content: prevContent + text };
    }
  }

  return done();
}
