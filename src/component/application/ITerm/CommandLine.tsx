import { memo, type ReactNode } from "react";
// constants
import { PROJECT_DIR } from "@constant/fileSystem";
import { HOST, MAC_NAME, NODE_VERSION } from "@constant/ITerm";
// lib
import { toDisplayPath } from "@lib/shell";

interface CommandLineProps {
  children: ReactNode;
  time?: string;
  cwd?: string;
}

function CommandLine({
  children,
  time,
  cwd = PROJECT_DIR,
}: CommandLineProps) {
  const inRepo = cwd === PROJECT_DIR || cwd.startsWith(`${PROJECT_DIR}/`);

  return (
    <div className="flex flex-col pt-5">
      <div className="flex justify-between gap-2">
        <div>
          <span className="text-sm font-semibold text-white">{HOST}</span>
          <span className="text-sm text-gray-300">@{MAC_NAME}</span>
          <span className="text-sm font-semibold text-white">
            {" "}
            {toDisplayPath(cwd)}
          </span>
        </div>
        {time && <span className="text-sm text-gray-300">[{time}]</span>}
      </div>

      <div className="flex justify-between gap-2 text-gray-300">
        <div className="min-w-0 break-all">
          <span className="font-semibold">{`>`}&nbsp;</span>
          <span className="text-green-500">$&nbsp;</span>
          {children}
        </div>
        {inRepo && (
          <span className="shrink-0 text-sm">
            ⬡ {NODE_VERSION} [
            <span className="font-semibold text-green-400">±main</span>{" "}
            <span className="text-green-400">✓</span>]
          </span>
        )}
      </div>
    </div>
  );
}

export default memo(CommandLine);
