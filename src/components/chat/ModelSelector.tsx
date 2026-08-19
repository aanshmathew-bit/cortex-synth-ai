import { Check, ChevronDown, Cpu } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

export type ModelId = "swift" | "reasoner" | "lite";

export const MODELS: { id: ModelId; label: string; hint: string }[] = [
  { id: "swift", label: "AMex Swift", hint: "Fast, balanced everyday answers" },
  { id: "reasoner", label: "AMex Reasoner", hint: "Deeper analysis and hard problems" },
  { id: "lite", label: "AMex Lite", hint: "Cheapest and quickest replies" },
];

export function ModelSelector({
  value,
  onChange,
}: {
  value: ModelId;
  onChange: (value: ModelId) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const active = MODELS.find((model) => model.id === value) ?? MODELS[0]!;

  useEffect(() => {
    if (!open) return;
    const onDocClick = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/60"
      >
        <Cpu className="size-3.5 text-accent" />
        <span className="max-w-[9rem] truncate">{active.label}</span>
        <ChevronDown className="size-3.5 text-muted-foreground" />
      </button>

      {open && (
        <ul
          role="listbox"
          className="absolute right-0 z-30 mt-2 w-64 overflow-hidden rounded-2xl border border-border bg-card/95 p-1.5 shadow-2xl backdrop-blur-xl"
        >
          {MODELS.map((model) => (
            <li key={model.id}>
              <button
                type="button"
                role="option"
                aria-selected={model.id === value}
                onClick={() => {
                  onChange(model.id);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-start gap-2 rounded-xl px-3 py-2 text-left transition-colors",
                  model.id === value ? "bg-primary/15" : "hover:bg-secondary",
                )}
              >
                <Check
                  className={cn(
                    "mt-0.5 size-3.5 shrink-0",
                    model.id === value ? "text-primary" : "opacity-0",
                  )}
                />
                <span>
                  <span className="block text-sm font-medium text-foreground">{model.label}</span>
                  <span className="block text-[0.7rem] text-muted-foreground">{model.hint}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
