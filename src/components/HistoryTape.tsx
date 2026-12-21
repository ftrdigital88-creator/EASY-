import { Trash2, X } from 'lucide-react';
import type { HistoryEntry } from '../lib/calculator';

interface HistoryTapeProps {
  entries: HistoryEntry[];
  onRecall: (entry: HistoryEntry) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  showCloseButton?: boolean;
  onClose?: () => void;
}

function formatEntryTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function HistoryTape({
  entries,
  onRecall,
  onDelete,
  onClearAll,
  showCloseButton = false,
  onClose,
}: HistoryTapeProps) {
  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#e2e5ea] dark:border-[#262a30]">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h2 className="text-[15px] font-semibold tracking-tight text-[#171a1f] dark:text-[#eef0f2] whitespace-nowrap">
            History
          </h2>
          {entries.length > 0 && (
            <span className="text-[12px] text-[#6b7280] dark:text-[#8b949e] tabular-nums whitespace-nowrap">
              {entries.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {entries.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium text-[#5f6672] hover:text-[#d9480f] dark:text-[#9aa2ac] dark:hover:text-[#f0652f] rounded-lg hover:bg-[#eceef1] dark:hover:bg-[#22262c] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              aria-label="Clear calculation history"
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.8} />
              Clear
            </button>
          )}
          {showCloseButton && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center w-9 h-9 text-[#5f6672] hover:text-[#171a1f] dark:text-[#9aa2ac] dark:hover:text-[#eef0f2] rounded-lg hover:bg-[#eceef1] dark:hover:bg-[#22262c] transition-colors cursor-pointer shrink-0"
              aria-label="Close history"
            >
              <X className="w-4 h-4" strokeWidth={2} />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Tape */}
      {entries.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4">
          <p className="text-[14px] font-medium text-[#495057] dark:text-[#b4bcc5]">
            No calculations yet
          </p>
          <p className="mt-1 text-[13px] text-[#7a828e] dark:text-[#7c848e] max-w-[220px] leading-relaxed">
            Completed results will appear here so you can recall them anytime.
          </p>
        </div>
      ) : (
        <ul className="flex-1 overflow-y-auto tape-scroll divide-y divide-[#eceef1] dark:divide-[#22262c] -mx-2 px-2 mt-1">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="group relative flex items-start justify-between gap-2 py-3.5"
            >
              <button
                type="button"
                onClick={() => onRecall(entry)}
                className="flex-1 min-w-0 text-right cursor-pointer rounded-lg px-2 py-1 -mx-2 -my-1 hover:bg-[#eef0f3] dark:hover:bg-[#20242a] transition-colors"
                title="Click to use this result"
              >
                <div className="text-[12px] text-[#757d88] dark:text-[#868e98] font-mono tabular-nums break-words">
                  {entry.expression} =
                </div>
                <div className="mt-1 text-[19px] font-mono font-medium text-[#171a1f] dark:text-[#eef0f2] tabular-nums break-all leading-tight">
                  {entry.result}
                </div>
                <div className="mt-1 text-[11px] text-[#8d95a0] dark:text-[#6f7782] tabular-nums">
                  {formatEntryTime(entry.timestamp)}
                </div>
              </button>

              <button
                type="button"
                onClick={() => onDelete(entry.id)}
                className="opacity-60 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 mt-1 p-1.5 text-[#8a929e] hover:text-[#d9480f] dark:text-[#6e7681] dark:hover:text-[#f0652f] rounded-md transition-all cursor-pointer shrink-0"
                aria-label={`Remove ${entry.expression} equals ${entry.result}`}
              >
                <X className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
