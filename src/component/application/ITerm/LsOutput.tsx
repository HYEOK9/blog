import { useState, useLayoutEffect, useRef, memo } from "react";
// lib
import type { LsEntry } from "@lib/shell";

interface LsOutputProps {
  entries: LsEntry[];
  long: boolean;
  one: boolean;
}

// 한글 등 전각 문자는 두 칸으로 계산
const textWidth = (text: string) =>
  text.replace(/[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7a3\uff00-\uff60]/g, "00")
    .length;

function LsOutput({ entries, long, one }: LsOutputProps) {
  const ref = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);
  const [chars, setChars] = useState(0);

  // 터미널 너비에 들어가는 글자 수 측정
  useLayoutEffect(() => {
    const measure = () => {
      if (!ref.current || !probeRef.current) return;
      const charWidth = probeRef.current.getBoundingClientRect().width / 10;
      if (charWidth) setChars(Math.floor(ref.current.clientWidth / charWidth));
    };

    measure();
    const observer = new ResizeObserver(measure);
    if (ref.current) observer.observe(ref.current);

    return () => observer.disconnect();
  }, []);

  // 실제 ls처럼 위에서 아래로 채운 뒤 다음 열로 이동
  const colWidth = Math.max(0, ...entries.map((e) => textWidth(e.name))) + 1;
  const cols = long || one ? 1 : Math.max(1, Math.floor(chars / colWidth));
  const rows = Math.max(1, Math.ceil(entries.length / cols));

  return (
    <div ref={ref} className="relative w-full text-sm text-gray-300">
      <span ref={probeRef} className="absolute invisible">
        0000000000
      </span>
      <div
        className="grid grid-flow-col justify-start whitespace-pre"
        style={{
          gridTemplateRows: `repeat(${rows}, auto)`,
          gridAutoColumns: long || one ? "max-content" : `${colWidth}ch`,
        }}
      >
        {entries.map(({ name, dir, size }) => (
          <div key={name}>
            {long &&
              `${dir ? "drwxr-xr-x" : "-rw-r--r--"} ${String(size).padStart(
                6,
              )} `}
            <span className={dir ? "font-semibold text-[#8ffafe]" : ""}>
              {name}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default memo(LsOutput);
