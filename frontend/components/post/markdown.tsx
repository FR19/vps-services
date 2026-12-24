import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { ReactNode } from 'react';
import { CodeBlock } from './code-block';
import { codeKey } from '@/lib/highlight';

export const slugify = (s: string) =>
  s.toLowerCase().replace(/[`*_]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const text = (n: ReactNode): string =>
  typeof n === 'string' || typeof n === 'number'
    ? String(n)
    : Array.isArray(n)
      ? n.map(text).join('')
      : n && typeof n === 'object' && 'props' in n
        ? text((n as { props: { children?: ReactNode } }).props.children)
        : '';

type Highlighted = Map<string, string>;

// Markdown body. Raw HTML is not rendered, so <details> blocks are split out first
// and rendered as real collapsible elements. `highlighted` comes from highlightMarkdown().
export function Markdown({ source, highlighted }: { source: string; highlighted: Highlighted }) {
  const parts: ReactNode[] = [];
  const re = /<details>\s*<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(source))) {
    parts.push(<Md key={k++} src={source.slice(last, m.index)} hl={highlighted} />);
    parts.push(
      <details key={k++} className="post-details my-6">
        <summary>{m[1].trim()}</summary>
        <div className="px-4 pb-1">
          <Md src={m[2]} hl={highlighted} />
        </div>
      </details>,
    );
    last = m.index + m[0].length;
  }
  parts.push(<Md key={k++} src={source.slice(last)} hl={highlighted} />);
  return <>{parts}</>;
}

function Md({ src, hl }: { src: string; hl: Highlighted }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        h2: ({ children }) => {
          const id = slugify(text(children));
          return (
            <h2
              id={id}
              className={id === 'on-a-real-engagement' ? 'engagement-heading' : id.startsWith('fixing-it') ? 'defence-heading' : undefined}
            >
              <a href={`#${id}`} className="hit">
                {children}
              </a>
            </h2>
          );
        },
        pre: ({ children }) => {
          const code = children as { props?: { className?: string; children?: ReactNode } };
          const lang = code?.props?.className?.replace('language-', '');
          const source = text(code?.props?.children).replace(/\n$/, '');
          return <CodeBlock lang={lang} code={source} html={hl.get(codeKey(lang, source))} />;
        },
        table: ({ children }) => (
          <div className="post-table my-6 overflow-x-auto">
            <table>{children}</table>
          </div>
        ),
        img: ({ src, alt }) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src?.startsWith('images/') ? `/blog/${src}` : src}
            alt={alt ?? ''}
            loading="lazy"
            className="my-6 w-full rounded-[10px] border border-line"
          />
        ),
        a: ({ href, children }) => (
          <a href={href} {...(href?.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>
            {children}
          </a>
        ),
      }}
    >
      {src}
    </ReactMarkdown>
  );
}
