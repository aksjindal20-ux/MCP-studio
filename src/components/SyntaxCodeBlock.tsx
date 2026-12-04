import React, { useMemo } from 'react';
import { Check, Copy, Download } from 'lucide-react';

interface SyntaxCodeBlockProps {
  code: string;
  language: 'json' | 'bash' | 'typescript' | 'markdown';
  title?: string;
  subtitle?: string;
  onCopy?: () => void;
  copied?: boolean;
  onDownload?: () => void;
  downloadLabel?: string;
  maxHeightClass?: string;
}

interface HighlightToken {
  text: string;
  className: string;
}

function tokenizeJsonLine(line: string): HighlightToken[] {
  const regex =
    /("(?:\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"\s*:)|("(?:\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*")|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;
  const result: HighlightToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      result.push({ text: line.slice(lastIndex, match.index), className: 'text-zinc-400' });
    }
    if (match[1]) {
      const colonIdx = match[1].lastIndexOf(':');
      result.push({ text: match[1].slice(0, colonIdx), className: 'text-sky-300' });
      result.push({ text: match[1].slice(colonIdx), className: 'text-zinc-500' });
    } else if (match[2]) {
      result.push({ text: match[2], className: 'text-emerald-300' });
    } else if (match[3]) {
      result.push({ text: match[3], className: 'text-amber-300' });
    } else if (match[4]) {
      result.push({ text: match[4], className: 'text-orange-300' });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    result.push({ text: line.slice(lastIndex), className: 'text-zinc-400' });
  }
  return result.length > 0 ? result : [{ text: line, className: 'text-zinc-300' }];
}

function tokenizeTsLine(line: string): HighlightToken[] {
  const trimmed = line.trim();
  if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('#!')) {
    return [{ text: line, className: 'text-zinc-500' }];
  }
  const regex =
    /('(?:\\'|[^'])*'|"(?:\\"|[^"])*"|`(?:\\`|[^`])*`)|\b(import|from|export|const|let|var|function|async|await|return|switch|case|default|if|else|new|throw|as|typeof|process)\b|\b(true|false|null|undefined)\b/g;
  const result: HighlightToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      result.push({ text: line.slice(lastIndex, match.index), className: 'text-zinc-200' });
    }
    if (match[1]) {
      result.push({ text: match[1], className: 'text-emerald-300' });
    } else if (match[2]) {
      result.push({ text: match[2], className: 'text-orange-300' });
    } else if (match[3]) {
      result.push({ text: match[3], className: 'text-amber-300' });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    result.push({ text: line.slice(lastIndex), className: 'text-zinc-200' });
  }
  return result.length > 0 ? result : [{ text: line, className: 'text-zinc-200' }];
}

function tokenizeBashLine(line: string): HighlightToken[] {
  const regex = /(\s--?[a-zA-Z0-9-]+)|("(?:\\"|[^"])*")|(claude\s+mcp\s+add)/g;
  const result: HighlightToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      result.push({ text: line.slice(lastIndex, match.index), className: 'text-zinc-200' });
    }
    if (match[1]) {
      result.push({ text: match[1], className: 'text-sky-300' });
    } else if (match[2]) {
      result.push({ text: match[2], className: 'text-emerald-300' });
    } else if (match[3]) {
      result.push({ text: match[3], className: 'text-orange-400 font-medium' });
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < line.length) {
    result.push({ text: line.slice(lastIndex), className: 'text-zinc-200' });
  }
  return result.length > 0 ? result : [{ text: line, className: 'text-zinc-200' }];
}

function tokenizeLine(line: string, language: SyntaxCodeBlockProps['language']): HighlightToken[] {
  if (language === 'json') return tokenizeJsonLine(line);
  if (language === 'typescript') return tokenizeTsLine(line);
  if (language === 'bash') return tokenizeBashLine(line);
  if (line.startsWith('#')) return [{ text: line, className: 'text-orange-300 font-semibold' }];
  if (line.startsWith('```')) return [{ text: line, className: 'text-zinc-500' }];
  return [{ text: line, className: 'text-zinc-200' }];
}

export const SyntaxCodeBlock: React.FC<SyntaxCodeBlockProps> = ({
  code,
  language,
  title,
  subtitle,
  onCopy,
  copied,
  onDownload,
  downloadLabel,
  maxHeightClass = 'max-h-[460px]',
}) => {
  const lines = useMemo(() => code.split('\n'), [code]);

  return (
    <div className="border border-zinc-800/90 rounded-lg bg-[#0c0c0f] overflow-hidden flex flex-col">
      {(title || onCopy || onDownload) && (
        <div className="flex items-center justify-between gap-4 px-4 py-2.5 border-b border-zinc-800/80 bg-[#111115]">
          <div className="flex items-center gap-2.5 min-w-0 text-xs">
            {title && <span className="font-mono font-medium text-zinc-200 truncate">{title}</span>}
            {subtitle && (
              <>
                <span className="text-zinc-600" aria-hidden="true">
                  ·
                </span>
                <span className="text-zinc-400 truncate">{subtitle}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onDownload && (
              <button
                type="button"
                onClick={onDownload}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{downloadLabel || 'Download'}</span>
              </button>
            )}
            {onCopy && (
              <button
                type="button"
                onClick={onCopy}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      <div className={`overflow-auto font-mono text-[12.5px] leading-6 ${maxHeightClass}`}>
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx} className="hover:bg-zinc-900/50">
                <td className="select-none text-right pr-4 pl-3 text-zinc-600 tabular-nums w-10 align-top">
                  {idx + 1}
                </td>
                <td className="pr-4 whitespace-pre">
                  {tokenizeLine(line, language).map((tok, tIdx) => (
                    <span key={tIdx} className={tok.className}>
                      {tok.text}
                    </span>
                  ))}
                  {line === '' ? '\u00A0' : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
