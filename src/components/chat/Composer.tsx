import { ArrowUp, Square } from "lucide-react";
import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

export type ChatMode = "quick" | "deep" | "creative";

const MODES: { id: ChatMode; label: string }[] = [
  { id: "quick", label: "Quick" },
  { id: "deep", label: "Deep" },
  { id: "creative", label: "Creative" },
];

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  streaming: boolean;
  mode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
}

export function Composer({
  value,
  onChange,
  onSubmit,
  onStop,
  streaming,
  mode,
  onModeChange,
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [value]);

  return (
    <div className="border-t border-border bg-background/90 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-xl">
      <div className="mx-auto w-full max-w-2xl space-y-2.5">
        <div className="flex gap-2 overflow-x-auto pb-0.5">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onModeChange(item.id)}
              aria-pressed={mode === item.id}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium tracking-wide transition-colors",
                mode === item.id
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
          className="flex items-end gap-2 rounded-3xl border border-border bg-card p-2 pl-4 focus-within:border-primary/60"
        >
          <textarea
            ref={textareaRef}
            value={value}
            rows={1}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                onSubmit();
              }
            }}
            placeholder="Ask ANex anything…"
            aria-label="Message ANex"
            className="max-h-40 flex-1 resize-none bg-transparent py-2 text-[0.95rem] text-foreground outline-none placeholder:text-muted-foreground"
          />
          {streaming ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Stop generating"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-secondary text-secondary-foreground transition-transform active:scale-95"
            >
              <Square className="size-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={value.trim().length === 0}
              aria-label="Send message"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95 disabled:opacity-40"
            >
              <ArrowUp className="size-5" />
            </button>
          )}
        </form>
        <p className="text-center text-[0.68rem] text-muted-foreground">
          ANex can make mistakes. Verify important details.
        </p>
      </div>
    </div>
  );
}
