// Syntax highlighting for post code blocks, done on the server with shiki: the browser
// gets coloured HTML and no highlighting JavaScript.
import { createHighlighter, type Highlighter } from 'shiki';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';

const THEME = 'github-dark-default';
const LANGS = [
  'bash', 'c', 'cpp', 'python', 'php', 'sql', 'xml', 'html', 'javascript', 'typescript',
  'json', 'yaml', 'go', 'rust', 'asm', 'diff', 'http', 'dockerfile', 'powershell', 'ini',
] as const;
const ALIASES: Record<string, string> = { sh: 'bash', shell: 'bash', zsh: 'bash', console: 'bash', py: 'python', js: 'javascript', ts: 'typescript', yml: 'yaml', nasm: 'asm', x86asm: 'asm', ps1: 'powershell' };

let highlighter: Promise<Highlighter> | undefined;
const getHighlighter = () => (highlighter ??= createHighlighter({ themes: [THEME], langs: [...LANGS] }));

// Highlighted HTML by language + code. Posts change rarely, so a small cache saves
// re-highlighting on every request; it's cleared when it grows too big.
const cache = new Map<string, string>();
const MAX_CACHE = 2000;

export const codeKey = (lang: string | undefined, code: string) => `${lang ?? ''}\u0000${code}`;

/** Highlights every fenced code block in a Markdown document. Unknown languages stay plain. */
export async function highlightMarkdown(markdown: string): Promise<Map<string, string>> {
  const blocks: { lang?: string; code: string }[] = [];
  const visit = (node: { type: string; lang?: string | null; value?: string; children?: unknown[] }) => {
    if (node.type === 'code') blocks.push({ lang: node.lang ?? undefined, code: node.value ?? '' });
    node.children?.forEach((c) => visit(c as typeof node));
  };
  // <details> blocks are rendered separately, but their Markdown is parsed the same way.
  visit(unified().use(remarkParse).use(remarkGfm).parse(markdown.replace(/<\/?(details|summary)>/g, '\n')) as never);

  const out = new Map<string, string>();
  if (blocks.length === 0) return out;
  const hl = await getHighlighter();
  for (const { lang, code } of blocks) {
    const key = codeKey(lang, code);
    let html = cache.get(key);
    if (html === undefined) {
      const name = lang ? (ALIASES[lang] ?? lang) : 'text';
      const known = (LANGS as readonly string[]).includes(name);
      html = hl.codeToHtml(code, { lang: known ? name : 'text', theme: THEME });
      if (cache.size >= MAX_CACHE) cache.clear();
      cache.set(key, html);
    }
    out.set(key, html);
  }
  return out;
}
