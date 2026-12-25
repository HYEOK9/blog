// 터미널의 가상 파일 시스템 초기값 (브라우저에 그대로 노출되니 비밀 값은 넣지 마세요)
export type FsNode =
  | { type: "dir"; children: Record<string, FsNode> }
  | { type: "file"; content: string };

export const HOME_DIR = "/Users/hyeok9";
export const PROJECT_DIR = `${HOME_DIR}/Repository/blog`;

const file = (content = ""): FsNode => ({ type: "file", content });
const dir = (children: Record<string, FsNode> = {}): FsNode => ({
  type: "dir",
  children,
});

export const createFileSystem = (): FsNode => {
  const blog = dir({
    ".gitignore": file("node_modules\n.next\n.env\n*.pem\n"),
    "dev-server.js": file(),
    "local.hyeok9.com-key.pem": file(),
    "local.hyeok9.com.pem": file(),
    "next-env.d.ts": file(),
    "next.config.js": file(),
    node_modules: dir({
      next: dir(),
      react: dir(),
      "react-dom": dir(),
      typescript: dir(),
      zustand: dir(),
    }),
    "package.json": file('{\n  "name": "blog",\n  "version": "0.1.0"\n}\n'),
    "pnpm-lock.yaml": file(),
    "postcss.config.js": file(),
    public: dir({ icon: dir(), "cursor.png": file() }),
    "README.md": file("# Blog\nhttps://blog-hyeok9.vercel.app\n"),
    src: dir({
      "@types": dir(),
      app: dir(),
      component: dir(),
      constant: dir(),
      lib: dir(),
      store: dir(),
    }),
    styles: dir({ "globals.css": file(), "theme.css": file() }),
    "tailwind.config.js": file(),
    "tsconfig.json": file(),
  });

  return dir({
    Users: dir({ hyeok9: dir({ Repository: dir({ blog }) }) }),
  });
};
