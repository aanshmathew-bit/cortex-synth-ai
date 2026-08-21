import { MessageSquare, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState, type ReactNode } from "react";

import amexLogo from "@/assets/amex-logo.png.asset.json";
import { cn } from "@/lib/utils";

export interface ThreadSummary {
  id: string;
  title: string;
  updatedAt: number;
}

interface ThreadSidebarProps {
  threads: ThreadSummary[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  open: boolean;
  onClose: () => void;
  footer?: ReactNode;
}

export function ThreadSidebar({
  threads,
  activeId,
  onSelect,
  onCreate,
  onRename,
  onDelete,
  open,
  onClose,
  footer,
}: ThreadSidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const commit = () => {
    if (editingId && draft.trim()) onRename(editingId, draft.trim());
    setEditingId(null);
  };

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close chat history"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-background/70 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-sidebar-border bg-sidebar transition-transform lg:static lg:z-auto lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-sidebar-border px-4 pb-3 pt-[max(0.85rem,env(safe-area-inset-top))]">
          <div className="flex items-center gap-2.5">
            <img src={amexLogo.url} alt="AMex logo" width={32} height={32} className="size-8 rounded-xl" />
            <span className="font-heading text-sm font-semibold tracking-tight">AMex</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat history"
            className="rounded-full p-1.5 text-muted-foreground hover:text-foreground lg:hidden"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-3">
          <button
            type="button"
            onClick={onCreate}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground transition-transform active:scale-[0.98]"
          >
            <Plus className="size-4" />
            New chat
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2 pb-4">
          {threads.length === 0 && (
            <p className="px-2 py-3 text-xs text-muted-foreground">No conversations yet.</p>
          )}
          {threads.map((thread) => (
            <div
              key={thread.id}
              className={cn(
                "group flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm transition-colors",
                thread.id === activeId
                  ? "bg-primary/15 text-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground",
              )}
            >
              {editingId === thread.id ? (
                <input
                  autoFocus
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onBlur={commit}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") commit();
                    if (event.key === "Escape") setEditingId(null);
                  }}
                  aria-label="Rename conversation"
                  className="min-w-0 flex-1 rounded-md bg-secondary px-2 py-1 text-sm text-foreground outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => onSelect(thread.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <MessageSquare className="size-3.5 shrink-0 text-accent" />
                  <span className="truncate">{thread.title}</span>
                </button>
              )}

              <button
                type="button"
                aria-label={`Rename ${thread.title}`}
                onClick={() => {
                  setEditingId(thread.id);
                  setDraft(thread.title);
                }}
                className="rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus:opacity-100 group-hover:opacity-100"
              >
                <Pencil className="size-3.5" />
              </button>
              <button
                type="button"
                aria-label={`Delete ${thread.title}`}
                onClick={() => onDelete(thread.id)}
                className="rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus:opacity-100 group-hover:opacity-100"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
        </nav>

        {footer}
      </aside>
    </>
  );
}
