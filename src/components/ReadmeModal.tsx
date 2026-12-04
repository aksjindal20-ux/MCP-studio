import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Download, X } from 'lucide-react';
import type { McpServerConfig } from '../types/mcp';
import { generateReadmeMarkdown } from '../utils/configExporters';
import { SyntaxCodeBlock } from './SyntaxCodeBlock';

interface ReadmeModalProps {
  open: boolean;
  server: McpServerConfig;
  onClose: () => void;
  onCopyText: (text: string, label: string) => void;
  onDownloadFile: (filename: string, content: string, mime: string) => void;
}

export const ReadmeModal: React.FC<ReadmeModalProps> = ({
  open,
  server,
  onClose,
  onCopyText,
  onDownloadFile,
}) => {
  const [copied, setCopied] = useState(false);

  const markdown = useMemo(() => generateReadmeMarkdown(server), [server]);

  if (!open) return null;

  const handleCopy = () => {
    onCopyText(markdown, 'README.md copied to clipboard');
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="readme-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-lg border border-zinc-800 bg-[#111115] overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-zinc-800">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-orange-400 shrink-0" aria-hidden="true" />
            <h2 id="readme-modal-title" className="text-sm font-semibold text-zinc-100 truncate">
              GitHub README.md
            </h2>
            <span className="text-zinc-600 text-xs" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-zinc-400 truncate">MIT © aks</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDownloadFile('README.md', markdown, 'text/markdown')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download .md</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-950 bg-orange-500 hover:bg-orange-400 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy README</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close GitHub README modal"
              className="p-1.5 text-zinc-400 hover:text-zinc-100 rounded hover:bg-zinc-800 transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          <SyntaxCodeBlock
            code={markdown}
            language="markdown"
            title="README.md"
            subtitle="Ready to paste into your GitHub repository"
            maxHeightClass="max-h-[60vh]"
          />
        </div>
      </div>
    </div>
  );
};
