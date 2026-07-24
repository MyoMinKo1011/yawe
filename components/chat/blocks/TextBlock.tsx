import type { ReactNode } from "react";

interface TextBlockProps {
  content: string;
}

function safeLink(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function renderInlineMarkdown(text: string): ReactNode[] {
  const tokens = text.split(
    /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\([^)]+\))/g,
  );

  return tokens.map((token, index) => {
    if (token.startsWith("**") && token.endsWith("**")) {
      return <strong key={index}>{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith("*") && token.endsWith("*")) {
      return <em key={index}>{token.slice(1, -1)}</em>;
    }
    const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const href = safeLink(linkMatch[2]);
      return href ? (
        <a
          key={index}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary underline underline-offset-2 hover:no-underline"
        >
          {linkMatch[1]}
        </a>
      ) : (
        <span key={index}>{linkMatch[1]}</span>
      );
    }
    return token;
  });
}

export function TextBlock({ content }: TextBlockProps) {
  if (!content) return null;

  const lines = content.replace(/\\n/g, "\n").split("\n");

  return (
    <div className="text-[15px] leading-7 space-y-2 break-words [overflow-wrap:anywhere] text-foreground/90">
      {lines.map((line, index) =>
        line.trim() ? (
          <p key={index}>{renderInlineMarkdown(line)}</p>
        ) : (
          <div key={index} className="h-1" aria-hidden="true" />
        ),
      )}
    </div>
  );
}
