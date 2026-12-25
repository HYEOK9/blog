import { create } from "zustand";
import { persist } from "zustand/middleware";
// constants
import { createFileSystem, PROJECT_DIR } from "@constant/fileSystem";
// lib
import { runCommand, type Output, type ShellState } from "@lib/shell";

export interface ILog {
  command: string;
  time: string;
  cwd: string;
  output: Output[];
}

interface terminalState extends ShellState {
  logs: ILog[];
  history: string[];
}

interface setTerminalState {
  execute: (command: string, time: string) => void;
  clear: () => void;
  reset: () => void;
}

const createInitialState = (): terminalState => ({
  fs: createFileSystem(),
  cwd: PROJECT_DIR,
  prevCwd: PROJECT_DIR,
  logs: [],
  history: [],
});

export const terminalStore = create<terminalState & setTerminalState>()(
  persist(
    (set) => ({
      ...createInitialState(),
      execute: (command, time) =>
        set((prev) => {
          const trimmed = command.trim();
          // localStorage 용량을 위해 개수 제한
          const history = trimmed
            ? [...prev.history, trimmed].slice(-200)
            : prev.history;
          const { state, output } = runCommand(trimmed, prev, history);
          const log = { command, time, cwd: prev.cwd, output };

          return { ...state, history, logs: [...prev.logs, log].slice(-100) };
        }),
      clear: () => set({ logs: [] }),
      reset: () => set(createInitialState()),
    }),
    { name: "terminal", version: 1 }
  )
);
