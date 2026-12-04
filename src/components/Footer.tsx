import React from 'react';
import { Github } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-zinc-800/80 bg-[#09090b] px-4 lg:px-6 py-2.5 flex items-center justify-between text-xs text-zinc-500">
      <div className="flex items-center gap-2">
        <span>MIT License</span>
        <span aria-hidden="true">•</span>
        <span>Built by aks</span>
      </div>
      <div className="flex items-center gap-4">
        <span className="hidden sm:inline text-zinc-600">100% client-side local processing</span>
        <a
          href="https://github.com/aks/mcp-studio"
          target="_blank"
          rel="noreferrer"
          aria-label="MCP Studio GitHub repository"
          className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <Github className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">GitHub</span>
        </a>
      </div>
    </footer>
  );
};
