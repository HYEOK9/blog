import { create } from "zustand";
import { persist } from "zustand/middleware";
// constants
import { createFileSystem, PROJECT_DIR } from "@constant/fileSystem";
// lib
import { runCommand, type Output, type ShellState } from "@lib/shell";

export interface ILog {
  id: number;
  command: string;
  time: string;
  cwd: string;
  output: (Output & { id: number })[];
}

interface terminalState extends ShellState {
  logs: ILog[];
  history: string[];
}

interface setTerminalState {
  execute: (command: string, time: string) => void;
  clear: () => void;
  endSession: () => void;
  reset: () => void;
}

let lastId = 0;
const createId = () => {
  lastId += 1;
  return lastId;
};

// 터미널을 닫으면 초기화되는 값
const createSession = () => ({
  cwd: PROJECT_DIR as string,
  prevCwd: PROJECT_DIR as string,
  logs: [] as ILog[],
  history: [] as string[],
});

export const terminalStore = create<terminalState & setTerminalState>()(
  persist(
    (set) => ({
      fs: createFileSystem(),
      ...createSession(),
      execute: (command, time) =>
        set((prev) => {
          const trimmed = command.trim();
          const history = trimmed ? [...prev.history, trimmed] : prev.history;
          const { state, output } = runCommand(trimmed, prev, history);
          const log = {
            id: createId(),
            command,
            time,
            cwd: prev.cwd,
            output: output.map((o) => ({ ...o, id: createId() })),
          };

          return { ...state, history, logs: [...prev.logs, log].slice(-100) };
        }),
      clear: () => set({ logs: [] }),
      endSession: () => set(createSession()),
      reset: () => set({ fs: createFileSystem(), ...createSession() }),
    }),
    {
      name: "terminal",
      version: 1,
      // 만든 폴더와 파일만 localStorage에 저장
      partialize: ({ fs }) => ({ fs }),
      // 예전에 저장된 명령어 기록은 불러오지 않음
      merge: (saved, current) => ({
        ...current,
        fs: (saved as Partial<terminalState> | undefined)?.fs ?? current.fs,
      }),
    },
  ),
);
