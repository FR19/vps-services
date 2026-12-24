'use client';

import { useState } from 'react';

// Code block with a language label and a copy button (exploits get copied a lot).
// html is shiki's highlighted <pre>, made on the server; without it the code is plain.
export function CodeBlock({ lang, code, html }: { lang?: string; code: string; html?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="post-code group relative my-6">
      <div className="flex items-center justify-between border-b border-line px-4 py-1.5 text-xs text-muted">
        <span>{lang ?? 'text'}</span>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="hit rounded px-2 py-0.5 hover:bg-line/60 hover:text-fg"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      {html ? (
        // shiki escapes the code; the HTML is generated on our server, not taken from the post.
        <div className="post-code-body" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <div className="post-code-body">
          <pre>
            <code>{code}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
