import {
  useState,
  useEffect,
  useRef,
  memo,
  type KeyboardEventHandler,
} from "react";
import dayjs from "dayjs";
// store
import { appStore } from "@store/appStore";
import { terminalStore } from "@store/terminalStore";
// lib
import { complete } from "@lib/complete";
import type { LsEntry } from "@lib/shell";
// constants
import { TERMINAL_TIME_FORMAT } from "@constant/ITerm";
// components
import CommandLine from "./CommandLine";
import LsOutput from "./LsOutput";
import StatusBar from "./StatusBar";

function ITerm() {
  const { openApp, closeApp } = appStore();
  const { fs, logs, cwd, history, execute, clear, endSession, reset } =
    terminalStore();

  const [now, setNow] = useState("");
  // Tab 자동완성 후보 목록
  const [candidates, setCandidates] = useState<LsEntry[]>([]);

  const containerRef = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLSpanElement>(null);
  // 위/아래 방향키로 탐색 중인 history 위치
  const historyIndex = useRef<number | null>(null);

  const focus = () => {
    ref.current?.focus();
  };

  useEffect(() => {
    setNow(dayjs().format(TERMINAL_TIME_FORMAT));
    const container = containerRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [logs]);

  useEffect(() => {
    focus();
  }, []);

  // 터미널을 껐다 켜면 처음부터 시작
  useEffect(() => endSession, [endSession]);

  useEffect(() => {
    const container = containerRef.current;
    if (candidates.length && container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [candidates]);

  const setInput = (text: string) => {
    if (!ref.current) return;
    ref.current.innerText = text;

    // 커서를 맨 뒤로 이동
    const range = document.createRange();
    range.selectNodeContents(ref.current);
    range.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  };

  const onKeyDown: KeyboardEventHandler<HTMLSpanElement> = (e) => {
    // Tab으로 포커스가 빠지지 않게 막음 (Shift+Tab은 그대로)
    const isTab = e.key === "Tab" && !e.shiftKey;
    if (isTab) e.preventDefault();

    if (e.nativeEvent.isComposing || !ref.current) return;

    if (isTab) {
      const result = complete(
        ref.current.innerText.replace(/\u00a0/g, " ").replace(/\n/g, ""),
        fs,
        cwd,
      );
      setInput(result.input);
      setCandidates(result.candidates);
      return;
    }
    setCandidates([]);

    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const step = e.key === "ArrowUp" ? -1 : 1;
      const index = Math.min(
        history.length,
        Math.max(0, (historyIndex.current ?? history.length) + step),
      );
      historyIndex.current = index;
      setInput(history[index] ?? "");
      return;
    }

    if (e.key !== "Enter") return;

    e.preventDefault();
    // contentEditable의 연속 공백(nbsp)을 일반 공백으로 변환
    const command = ref.current.innerText
      .replace(/\u00a0/g, " ")
      .replace(/\n/g, "");
    historyIndex.current = null;
    ref.current.innerText = "";

    switch (command.trim()) {
      case "exit":
        closeApp("ITerm");
        return;

      case "clear":
        clear();
        break;

      case "reset":
        reset();
        break;

      case "code":
      case "code .":
        execute(command, now);
        openApp("Code");
        return;

      default:
        execute(command, now);
        break;
    }
    focus();
  };

  return (
    <div
      className="flex w-full h-full flex-col pl-3 pr-3 pt-0 bg-black overflow-scroll terminal font-mono"
      onClick={focus}
      role="presentation"
      ref={containerRef}
    >
      <StatusBar />

      {logs.map((log) => (
        <div key={log.id}>
          <CommandLine time={log.time} cwd={log.cwd}>
            <span className="whitespace-pre-wrap">{log.command}</span>
          </CommandLine>

          {log.output.map((output) =>
            output.type === "ls" ? (
              <LsOutput
                key={output.id}
                entries={output.entries}
                long={output.long}
                one={output.one}
              />
            ) : (
              <div
                key={output.id}
                className="text-sm text-gray-300 whitespace-pre-wrap break-all"
              >
                {output.text}
              </div>
            ),
          )}
        </div>
      ))}

      <CommandLine time={now} cwd={cwd}>
        <span
          className="outline-none caret-transparent whitespace-pre-wrap"
          onKeyDown={onKeyDown}
          ref={ref}
          contentEditable
          suppressContentEditableWarning
          role="presentation"
        />
        <span className="bg-[#c6c6c6]">&nbsp;</span>
      </CommandLine>

      {candidates.length > 0 && (
        <LsOutput entries={candidates} long={false} one={false} />
      )}
    </div>
  );
}

export default memo(ITerm);
