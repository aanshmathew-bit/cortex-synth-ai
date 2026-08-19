import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import amexIcon from "@/assets/amex-icon.png";
import { ChatMessage, type ChatMessageData } from "@/components/chat/ChatMessage";
import { Composer, type ChatMode } from "@/components/chat/Composer";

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

const STORAGE_KEY = "amex.chat.v1";

const SUGGESTIONS = [
  "Explain quantum computing like I'm 12",
  "Plan a 3-day trip to Kyoto on a budget",
  "Draft a polite follow-up email to a recruiter",
  "Compare React Query and SWR for a small app",
];

function newId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function Index() {
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<ChatMode>("quick");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setMessages(JSON.parse(raw) as ChatMessageData[]);
    } catch {
      /* ignore corrupted history */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-60)));
    } catch {
      /* storage unavailable */
    }
  }, [messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, streaming]);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || streaming) return;

      setError(null);
      setInput("");
      const userMessage: ChatMessageData = { id: newId(), role: "user", content: trimmed };
      const replyId = newId();
      const history = [...messages, userMessage];
      setMessages([...history, { id: replyId, role: "assistant", content: "" }]);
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
                setMessages((current) =>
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
          setMessages((current) => current.filter((item) => item.id !== replyId));
          setError("AMex returned an empty response. Try again.");
        }
      } catch (caught) {
        if ((caught as Error).name !== "AbortError") {
          setMessages((current) =>
            current.filter((item) => item.id !== replyId || item.content.length > 0),
          );
          setError((caught as Error).message);
        }
      } finally {
        abortRef.current = null;
        setStreaming(false);
      }
    },
    [messages, mode, streaming],
  );

  const stop = () => abortRef.current?.abort();

  const reset = () => {
    stop();
    setMessages([]);
    setError(null);
  };

  return (
    <div className="flex h-[100dvh] flex-col bg-background">
      <header className="flex items-center justify-between border-b border-border px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2.5">
          <img
            src={amexIcon}
            alt="AMex logo"
            width={36}
            height={36}
            className="size-9 rounded-2xl"
          />
          <div className="leading-tight">
            <h1 className="font-heading text-base font-semibold tracking-tight">AMex</h1>
            <p className="text-[0.68rem] uppercase tracking-[0.2em] text-muted-foreground">
              universal assistant
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={reset}
          className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <Plus className="size-3.5" />
          New
        </button>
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
  );
}
