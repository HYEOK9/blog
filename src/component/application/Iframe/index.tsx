import { memo } from "react";
// store
import { cursorStore } from "@store/cursorStore";

interface IframeProps {
  src: string;
}

function Iframe({ src }: IframeProps) {
  const isDragging = cursorStore((state) => state.isDragging);

  return (
    <iframe
      className={`w-full h-full rounded-b-xl border-0 ${
        isDragging ? "pointer-events-none" : ""
      }`}
      src={src}
      title="VS Code"
      loading="eager"
      allow="accelerometer; camera; encrypted-media; geolocation; gyroscope; microphone; midi; clipboard-read; clipboard-write"
    />
  );
}

export default memo(Iframe);
