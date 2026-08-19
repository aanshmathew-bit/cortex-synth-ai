import { cn } from "@/lib/utils";

export type ChatRole = "user" | "assistant";

export interface ChatMessageData {
  id: string;
  role: ChatRole;
  content: string;
}

function renderContent(content: string) {
  return content.split(/\n{2,}/).map((block, blockIndex) => {
    const lines = block.split("\n").filter((line) => line.trim().length > 0);
    const isList = lines.length > 0 && lines.every((line) => /^\s*([-*•]|\d+[.)])\s+/.test(line));

    if (isList) {
      return (
        <ul key={blockIndex} className="ml-1 space-y-1.5">
          {lines.map((line, lineIndex) => (
            <li key={lineIndex} className="flex gap-2">
              <span className="mt-[0.45rem] size-1.5 shrink-0 rounded-full bg-primary/70" />
              <span>{inline(line.replace(/^\s*([-*•]|\d+[.)])\s+/, ""))}</span>
            </li>
          ))}
        </ul>
      );
    }

    return <p key={blockIndex}>{inline(block)}</p>;
  });
}

function inline(text: string) {
  const cleaned = text.replace(/^#{1,6}\s*/gm, "");
  return cleaned.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={index} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={index}
          className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[0.8em] text-accent-foreground"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

export function ChatMessage({ message, pending }: { message: ChatMessageData; pending?: boolean }) {
  const isUser = message.role === "user";

  return (
    <div className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[88%] space-y-3 rounded-3xl px-4 py-3 text-[0.95rem] leading-relaxed",
          isUser
            ? "rounded-br-lg bg-primary text-primary-foreground"
            : "rounded-bl-lg border border-border bg-card text-card-foreground",
        )}
      >
        {!isUser && (
          <span className="block text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-primary">
            AMex
          </span>
        )}
        <div className="space-y-3 whitespace-pre-wrap break-words">
          {message.content ? renderContent(message.content) : null}
          {pending && !message.content && (
            <span className="flex gap-1.5 py-1" aria-label="AMex is thinking">
              <span className="size-2 animate-bounce rounded-full bg-primary [animation-delay:-0.2s]" />
              <span className="size-2 animate-bounce rounded-full bg-primary [animation-delay:-0.1s]" />
              <span className="size-2 animate-bounce rounded-full bg-primary" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
