import { type Message } from "@/lib/data-access";
import { Badge } from "@/components/ui";
import { CodeBlock } from "./CodeBlock";

interface MessageBubbleProps {
  message: Message;
}

function MessageBubble({ message }: MessageBubbleProps) {
  const isAssistant = message.role === "assistant";

  return (
    <div
      className={[
        "flex gap-[var(--space-3)] max-w-[800px]",
        isAssistant ? "self-start" : "self-end flex-row-reverse",
      ].join(" ")}
    >
      {/* Avatar */}
      <div
        className={[
          "w-8 h-8 rounded-[var(--radius-full)] flex items-center justify-center flex-shrink-0 text-[var(--fs-xs)] font-[var(--fw-semibold)]",
          isAssistant
            ? "bg-[var(--color-accent-light)] text-[var(--color-accent)] ring-2 ring-[var(--color-accent)]/20"
            : "bg-[var(--color-primary-light)] text-[var(--color-primary)]",
        ].join(" ")}
      >
        {isAssistant ? "AI" : "U"}
      </div>

      {/* Content */}
      <div
        className={[
          "flex flex-col gap-[var(--space-1)] min-w-0 max-w-full",
        ].join(" ")}
      >
        <div
          className={[
            "px-[var(--space-4)] py-[var(--space-3)] rounded-[var(--radius-lg)]",
            isAssistant
              ? "bg-[var(--color-accent-light)] text-[var(--color-text)]"
              : "bg-[var(--color-primary)] text-white",
          ].join(" ")}
        >
          <div className="text-[var(--fs-base)] leading-relaxed whitespace-pre-wrap break-words prose-content">
            <MessageContent content={message.content} isAssistant={isAssistant} />
          </div>
        </div>

        {/* Meta */}
        <div className="flex items-center gap-[var(--space-2)] px-[var(--space-1)] flex-wrap">
          <span className="text-[var(--fs-xs)] text-[var(--color-text-muted)]">
            {new Date(message.createdAt).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}
          </span>
          {isAssistant && message.model && (
            <Badge variant="accent">{message.model.split("/").pop()}</Badge>
          )}
          {isAssistant && message.taskType && (
            <Badge variant="default">{message.taskType.replace(/_/g, " ")}</Badge>
          )}
          {isAssistant && message.wasFallback && (
            <Badge variant="warning">Fallback</Badge>
          )}
          {isAssistant && message.provider && message.provider !== "openrouter" && (
            <Badge variant="success">{message.provider}</Badge>
          )}
          {isAssistant && message.tokenCount && (
            <span className="text-[var(--fs-xs)] text-[var(--color-text-muted)]">
              {message.tokenCount} tokens
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/** Parse content and render code blocks separately */
function MessageContent({ content, isAssistant }: { content: string; isAssistant: boolean }) {
  // Split by code fences
  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("```")) {
          const match = part.match(/```(\w+)?\n?([\s\S]*?)```/);
          if (match) {
            return (
              <CodeBlock key={i} language={match[1] || ""} code={match[2].trim()} />
            );
          }
        }
        // Regular text — simple markdown-ish rendering
        return (
          <span key={i} className={!isAssistant ? "text-white" : ""}>
            {part.split("\n").map((line, j) => {
              if (line.startsWith("## ")) {
                return <strong key={j} className="block mt-[var(--space-3)] mb-[var(--space-1)] text-[var(--fs-base)] font-[var(--fw-semibold)]">{line.slice(3)}</strong>;
              }
              if (line.startsWith("- ")) {
                return <span key={j} className="block pl-[var(--space-3)]">{line}</span>;
              }
              if (line.match(/^\d+\.\s/)) {
                return <span key={j} className="block pl-[var(--space-3)]">{line}</span>;
              }
              return <span key={j} className="block">{line || "\u200B"}</span>;
            })}
          </span>
        );
      })}
    </>
  );
}

export { MessageBubble };
