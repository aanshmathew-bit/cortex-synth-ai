import { createFileRoute } from "@tanstack/react-router";
import { Menu, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import amexLogo from "@/assets/amex-logo.png.asset.json";
import { AccountMenu } from "@/components/chat/AccountMenu";
import { ChatMessage, type ChatMessageData } from "@/components/chat/ChatMessage";
import { Composer, type ChatMode } from "@/components/chat/Composer";
import { ModelSelector, type ModelId } from "@/components/chat/ModelSelector";
import { ThreadSidebar } from "@/components/chat/ThreadSidebar";
import { supabase } from "@/integrations/supabase/client";
import * as data from "@/lib/chat-data";

export const Route = createFileRoute("/_authenticated/chat")({
  head: () => ({
    meta: [
      { title: "AMex Chat — Your Universal AI Assistant" },
      {
        name: "description",
        content:
          "Chat with AMex: quick answers, deep reasoning and creative writing, with history synced to your account.",
      },
      { property: "og:title", content: "AMex Chat" },
      {
        property: "og:description",
        content: "Your AMex conversations, synced across every device.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ChatPage,
});

const SUGGESTIONS = [
  "Explain quantum computing like I'm 12",
  "Plan a 3-day trip to Kyoto on a budget",
  "Draft a polite follow-up email to a recruiter",
  "Compare React Query and SWR for a small app",
];

function ChatPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [profile, setProfile] = useState<data.Profile | null>(null);
  const [threads, setThreads] = useState<data.DbThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<ChatMode>("quick");
  const [model, setModel] = useState<ModelId>("swift");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user || cancelled) return;
      setUserId(user.id);
      setEmail(user.email ?? "");
      try {
        const [loadedProfile, loadedThreads] = await Promise.all([
          data.fetchProfile(user.id),
          data.fetchThreads(),
        ]);
        if (cancelled) return;
        setProfile(loadedProfile);
        if (loadedProfile?.default_model) setModel(loadedProfile.default_model as ModelId);
        if (loadedThreads.length > 0) {
          setThreads(loadedThreads);
          setActiveId(loadedThreads[0]!.id);
        } else {
          const thread = await data.createThread(user.id);
          if (cancelled) return;
          setThreads([thread]);
          setActiveId(thread.id);
        }
      } catch (caught) {
        if (!cancelled) setError((caught as Error).message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!activeId) return;
    let cancelled = false;
    data
      .fetchMessages(activeId)
      .then((loaded) => {
        if (!cancelled) setMessages(loaded);
      })
      .catch((caught: Error) => {
        if (!cancelled) setError(caught.message);
      });
    return () => {
      cancelled = true;
    };
  }, [activeId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, streaming]);

  const activeThread = useMemo(
    () => threads.find((thread) => thread.id === activeId) ?? null,
    [threads, activeId],
  );

  const stop = () => abortRef.current?.abort();

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || streaming || !activeId || !userId) return;

      setError(null);
      setInput("");
      const history: ChatMessageData[] = [
        ...messages,
        { id: "local-user", role: "user", content: trimmed },
      ];
      const shouldTitle = messages.length === 0;
      setMessages(history);
      setStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;
      let replyRowId: string | null = null;
      let assembled = "";

      try {
        await data.insertMessage({
          threadId: activeId,
          userId,
          role: "user",
          content: trimmed,
        });
        if (shouldTitle) {
          const title = trimmed.slice(0, 42) || "New chat";
          await data.renameThread(activeId, title);
          setThreads((current) =>
            current.map((thread) => (thread.id === activeId ? { ...thread, title } : thread)),
          );
        }
        replyRowId = await data.insertMessage({
          threadId: activeId,
          userId,
          role: "assistant",
          content: "",
        });
        setMessages((current) => [
          ...current,
          { id: replyRowId!, role: "assistant", content: "" },
        ]);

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

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            const chunk = line.slice(5).trim();
            if (!chunk || chunk === "[DONE]") continue;
            try {
              const delta = JSON.parse(chunk).choices?.[0]?.delta?.content;
              if (typeof delta === "string" && delta.length > 0) {
                assembled += delta;
                setMessages((current) =>
                  current.map((item) =>
                    item.id === replyRowId ? { ...item, content: assembled } : item,
                  ),
                );
              }
            } catch {
              /* partial chunk, ignore */
            }
          }
        }

        if (assembled) {
          await data.updateMessageContent(replyRowId, assembled);
        } else {
          await data.deleteMessage(replyRowId);
          setMessages((current) => current.filter((item) => item.id !== replyRowId));
          setError("AMex returned an empty response. Try again.");
        }
        await data.touchThread(activeId);
      } catch (caught) {
        if ((caught as Error).name === "AbortError") {
          if (replyRowId) {
            if (assembled) await data.updateMessageContent(replyRowId, assembled);
            else await data.deleteMessage(replyRowId);
          }
        } else {
          if (replyRowId && !assembled) {
            await data.deleteMessage(replyRowId);
            setMessages((current) => current.filter((item) => item.id !== replyRowId));
          }
          setError((caught as Error).message);
        }
      } finally {
        abortRef.current = null;
        setStreaming(false);
      }
    },
    [activeId, messages, mode, model, streaming, userId],
  );

  const handleCreate = async () => {
    if (!userId) return;
    stop();
    try {
      const thread = await data.createThread(userId);
      setThreads((current) => [thread, ...current]);
      setActiveId(thread.id);
      setMessages([]);
      setError(null);
      setSidebarOpen(false);
    } catch (caught) {
      setError((caught as Error).message);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await data.deleteThread(id);
      const remaining = threads.filter((thread) => thread.id !== id);
      if (remaining.length === 0 && userId) {
        const thread = await data.createThread(userId);
        setThreads([thread]);
        setActiveId(thread.id);
        setMessages([]);
        return;
      }
      setThreads(remaining);
      if (id === activeId) setActiveId(remaining[0]?.id ?? null);
    } catch (caught) {
      setError((caught as Error).message);
    }
  };

  const handleRename = async (id: string, title: string) => {
    setThreads((current) =>
      current.map((thread) => (thread.id === id ? { ...thread, title } : thread)),
    );
    try {
      await data.renameThread(id, title);
    } catch (caught) {
      setError((caught as Error).message);
    }
  };

  const handleModelChange = (next: ModelId) => {
    setModel(next);
    if (userId) void data.upsertProfile(userId, { default_model: next });
  };

  return (
    <div className="flex h-[100dvh] bg-background text-foreground">
      <ThreadSidebar
        threads={threads}
        activeId={activeId}
        onSelect={(id) => {
          stop();
          setActiveId(id);
          setError(null);
          setSidebarOpen(false);
        }}
        onCreate={handleCreate}
        onRename={handleRename}
        onDelete={handleDelete}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        footer={
          <AccountMenu email={email} profile={profile} onProfileChange={setProfile} />
        }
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
              {activeThread?.title ?? "New chat"}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <ModelSelector value={model} onChange={handleModelChange} />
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
