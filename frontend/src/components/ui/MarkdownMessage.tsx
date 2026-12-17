import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownMessageProps {
  content: string;
}

export function MarkdownMessage({ content }: MarkdownMessageProps) {
  return (
    <div className="space-y-2.5 text-xs leading-relaxed text-slate-100 sm:text-sm">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="mt-2 text-base font-bold text-white">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-2 text-sm font-bold text-white">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-2.5 border-b border-slate-700/60 pb-1 text-xs font-bold uppercase tracking-wider text-blue-300">
              {children}
            </h3>
          ),
          p: ({ children }) => <p className="leading-relaxed text-slate-100">{children}</p>,
          strong: ({ children }) => (
            <strong className="font-semibold text-white">{children}</strong>
          ),
          em: ({ children }) => <em className="italic text-slate-200">{children}</em>,
          ul: ({ children }) => (
            <ul className="list-disc space-y-1 pl-5 text-slate-200">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1 pl-5 text-slate-200">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-blue-400/70 bg-blue-500/10 px-3 py-1.5 text-slate-200">
              {children}
            </blockquote>
          ),
          code: ({ className, children }) => {
            const isBlock = Boolean(className);
            if (isBlock) {
              return (
                <code className="block overflow-x-auto rounded-lg border border-slate-700/80 bg-[#060b16] p-3 font-mono text-xs text-cyan-200">
                  {children}
                </code>
              );
            }
            return (
              <code className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300">
                {children}
              </code>
            );
          },
          pre: ({ children }) => <pre className="my-2 overflow-x-auto">{children}</pre>,
          table: ({ children }) => (
            <div className="my-2.5 overflow-x-auto rounded-xl border border-slate-700/80 bg-[#070d19]">
              <table className="w-full border-collapse text-left text-xs">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[#0d172e] text-[11px] font-semibold uppercase tracking-wider text-blue-300">
              {children}
            </thead>
          ),
          tbody: ({ children }) => (
            <tbody className="divide-y divide-slate-800/80">{children}</tbody>
          ),
          tr: ({ children }) => <tr className="hover:bg-blue-500/5">{children}</tr>,
          th: ({ children }) => (
            <th className="border-b border-slate-700/80 px-3 py-2 font-semibold text-blue-200">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 align-top text-slate-200">{children}</td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
