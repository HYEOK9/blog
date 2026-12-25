// lib
import { resolvePath, lookup, type LsEntry } from "@lib/shell";
// constants
import type { FsNode } from "@constant/fileSystem";

const COMMANDS = (
  "cat cd clear code cp date echo exit help history ls " +
  "mkdir mv pwd reset rm rmdir touch whoami"
).split(" ");

// 후보들의 공통 접두어 (대소문자 무시)
const commonPrefix = (names: string[]) =>
  names.reduce((prefix, name) => {
    let i = 0;
    while (i < prefix.length && prefix[i].toLowerCase() === name[i]?.toLowerCase())
      i += 1;
    return prefix.slice(0, i);
  });

export function complete(
  input: string,
  fs: FsNode,
  cwd: string,
): { input: string; candidates: LsEntry[] } {
  // 마지막 단어만 자동완성 (따옴표로 감싼 공백 포함)
  const word = input.match(/(?:"[^"]*"?|'[^']*'?|[^\s>"'])*$/)?.[0] ?? "";
  const before = input.slice(0, input.length - word.length);
  const fragment = word.replace(/["']/g, "");
  const isCommand = !before.trim();

  if (fragment === "~") return { input: `${before}~/`, candidates: [] };

  const cut = fragment.lastIndexOf("/") + 1;
  const dirPart = fragment.slice(0, cut);
  const namePart = fragment.slice(cut);

  let entries: LsEntry[] = [];
  if (isCommand) {
    entries = COMMANDS.map((name) => ({ name, dir: false, size: 0 }));
  } else {
    const node = lookup(fs, resolvePath(dirPart || ".", cwd));
    if (node?.type === "dir") {
      const onlyDir = /^\s*(cd|rmdir)\s/.test(before);
      entries = Object.keys(node.children)
        .map((name) => ({
          name,
          dir: node.children[name].type === "dir",
          size: 0,
        }))
        .filter((entry) => entry.dir || !onlyDir);
    }
  }

  const matches = entries
    .filter(
      ({ name }) =>
        name.toLowerCase().startsWith(namePart.toLowerCase()) &&
        (namePart.startsWith(".") || !name.startsWith(".")),
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  if (!matches.length) return { input, candidates: [] };

  const single = matches.length === 1 ? matches[0] : undefined;
  const name = single?.name ?? commonPrefix(matches.map((m) => m.name));

  // 더 채울 글자가 없으면 후보 목록을 보여줌
  if (!single && name.length <= namePart.length) {
    return { input, candidates: matches };
  }

  const path = dirPart + name + (single?.dir ? "/" : "");
  const quoted = /[\s>]/.test(path) ? `"${path}"` : path;
  const space = single && !single.dir ? " " : "";

  return { input: before + quoted + space, candidates: [] };
}
