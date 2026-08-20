import { createFileRoute } from "@tanstack/react-router";
import { Menu, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import amexLogo from "@/assets/amex-logo.png.asset.json";
import { ChatMessage, type ChatMessageData } from "@/components/chat/ChatMessage";
import { Composer, type ChatMode } from "@/components/chat/Composer";
import { ModelSelector, type ModelId } from "@/components/chat/ModelSelector";
import { ThreadSidebar, type ThreadSummary } from "@/components/chat/ThreadSidebar";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AMex — Your Universal AI Assistant" },
      {
        name: "description",
        content:
          "AMex is a mobile-first AI super-assistant: quick answers, deep reasoning and creative writing in one installable chat app.",
      },
      { property: "og:title", content: "AMex — Your Universal AI Assistant" },
      {
        property: "og:description",
        content:
          "Chat with AMex for quick answers, structured deep analysis or creative work — installable on your phone.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const STORAGE_KEY = "amex.threads.v1";

interface Thread extends ThreadSummary {
  messages: ChatMessageData[];
}

const SUGGESTIONS = [
  "Explain quantum computing like I'm 12",
  "Plan a 3-day trip to Kyoto on a budget",
  "Draft a polite follow-up email to a recruiter",
  "Compare React Query and SWR for a small app",
];

function newId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function createThread(): Thread {
  return { id: newId(), title: "New chat", updatedAt: Date.now(), messages: [] };
}

function Index() {
  const [threads, setThreads] = useState<Thread[]>(() => [createThread()]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<ChatMode>("quick");
  const [model, setModel] = useState<ModelId>("swift");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const saved = raw ? (JSON.parse(raw) as Thread[]) : [];
      if (saved.length > 0) {
        setThreads(saved);
        setActiveId(saved[0]!.id);
        return;
      }
    } catch {
      /* ignore corrupted history */
    }
    setThreads((current) => {
      setActiveId(current[0]!.id);
      return current;
    });
  }, []);

  useEffect(() => {
    if (!activeId) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(threads.slice(0, 40)));
    } catch {
      /* storage unavailable */
    }
  }, [threads, activeId]);

  const active = useMemo(
    () => threads.find((thread) => thread.id === activeId) ?? threads[0],
    [threads, activeId],
  );
  const messages = active?.messages ?? [];

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, streaming]);

  const patchActive = useCallback(
    (updater: (messages: ChatMessageData[]) => ChatMessageData[], title?: string) => {
      setThreads((current) =>
        current.map((thread) =>
          thread.id === active?.id
            ? {
                ...thread,
                title: title ?? thread.title,
                updatedAt: Date.now(),
                messages: updater(thread.messages),
              }
            : thread,
        ),
      );
    },
    [active?.id],
  );

  const stop = () => abortRef.current?.abort();

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || streaming || !active) return;

      setError(null);
      setInput("");
      const userMessage: ChatMessageData = { id: newId(), role: "user", content: trimmed };
      const replyId = newId();
      const history = [...active.messages, userMessage];
      const nextTitle =
        active.messages.length === 0 ? trimmed.slice(0, 42) || "New chat" : active.title;
      patchActive(() => [...history, { id: replyId, role: "assistant", content: "" }], nextTitle);
      setStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "content-type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            mode,
            model,
            messages: history.map(({ role, content }) => ({ role, content })),
          }),
        });

        if (!response.ok || !response.body) {
          const payload = await response.json().catch(() => null);
          throw new Error(payload?.error ?? "AMex could not answer right now.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let assembled = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (!data || data === "[DONE]") continue;
            try {
              const delta = JSON.parse(data).choices?.[0]?.delta?.content;
              if (typeof delta === "string" && delta.length > 0) {
                assembled += delta;
                patchActive((current) =>
                  current.map((item) =>
                    item.id === replyId ? { ...item, content: assembled } : item,
                  ),
                );
              }
            } catch {
              /* partial chunk, ignore */
            }
          }
        }

        if (!assembled) {
          patchActive((current) => current.filter((item) => item.id !== replyId));
          setError("AMex returned an empty response. Try again.");
        }
      } catch (caught) {
        if ((caught as Error).name !== "AbortError") {
          patchActive((current) =>
            current.filter((item) => item.id !== replyId || item.content.length > 0),
          );
          setError((caught as Error).message);
        }
      } finally {
        abortRef.current = null;
        setStreaming(false);
      }
    },
    [active, mode, model, patchActive, streaming],
  );

  const handleCreate = () => {
    stop();
    const thread = createThread();
    setThreads((current) => [thread, ...current]);
    setActiveId(thread.id);
    setError(null);
    setSidebarOpen(false);
  };

  const handleDelete = (id: string) => {
    setThreads((current) => {
      const remaining = current.filter((thread) => thread.id !== id);
      const next = remaining.length > 0 ? remaining : [createThread()];
      if (id === activeId) setActiveId(next[0]!.id);
      return next;
    });
  };

  return (
    <div className="flex h-[100dvh] bg-background text-foreground">
      <ThreadSidebar
        threads={threads.map(({ id, title, updatedAt }) => ({ id, title, updatedAt }))}
        activeId={active?.id ?? null}
        onSelect={(id) => {
          stop();
          setActiveId(id);
          setError(null);
          setSidebarOpen(false);
        }}
        onCreate={handleCreate}
        onRename={(id, title) =>
          setThreads((current) =>
            current.map((thread) => (thread.id === id ? { ...thread, title } : thread)),
          )
        }
        onDelete={handleDelete}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-border bg-card/40 px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-xl">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open chat history"
              className="grid size-9 place-items-center rounded-xl border border-border text-muted-foreground hover:text-foreground lg:hidden"
            >
              <Menu className="size-4" />
            </button>
            <img
              src={amexLogo.url}
              alt="AMex logo"
              width={32}
              height={32}
              className="size-8 rounded-xl lg:hidden"
            />
            <h1 className="truncate font-heading text-sm font-semibold tracking-tight">
              {active?.title ?? "New chat"}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <ModelSelector value={model} onChange={setModel} />
            <button
              type="button"
              onClick={handleCreate}
              aria-label="New chat"
              className="hidden size-9 place-items-center rounded-xl border border-border text-muted-foreground hover:text-foreground lg:grid"
            >
              <Plus className="size-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-3 py-4">
          <div className="mx-auto w-full max-w-2xl space-y-4">
            {messages.length === 0 ? (
              <section className="space-y-5 pt-6">
                <div className="space-y-2">
                  <h2 className="font-heading text-2xl font-semibold leading-snug">
                    Ask anything.
                    <br />
                    <span className="text-primary">Get the right depth back.</span>
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Quick for fast answers, Deep for structured analysis, Creative for ideas and
                    writing.
                  </p>
                </div>
                <div className="grid gap-2">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => send(suggestion)}
                      className="rounded-2xl border border-border bg-card px-4 py-3 text-left text-sm text-card-foreground transition-colors hover:border-primary/50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </section>
            ) : (
              messages.map((message, index) => (
                <ChatMessage
                  key={message.id}
                  message={message}
                  pending={streaming && index === messages.length - 1}
                />
              ))
            )}

            {error && (
              <p
                role="alert"
                className="rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
              >
                {error}
              </p>
            )}
            <div ref={endRef} />
          </div>
        </main>

        <Composer
          value={input}
          onChange={setInput}
          onSubmit={() => send(input)}
          onStop={stop}
          streaming={streaming}
          mode={mode}
          onModeChange={setMode}
        />
      </div>
    </div>
  );
}
