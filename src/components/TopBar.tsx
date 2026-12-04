import React from 'react';
import { BookOpen, Database, Menu, Terminal } from 'lucide-react';
import type { WorkspaceTab } from '../types/mcp';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onLoadSample: () => void;
  onOpenReadme: () => void;
  onToggleMobileMenu: () => void;
  auditIssueCount: number;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'designer', label: 'Designer' },
  { id: 'playground', label: 'Playground' },
  { id: 'auditor', label: 'Token Auditor' },
  { id: 'export', label: 'Export Config' },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  onLoadSample,
  onOpenReadme,
  onToggleMobileMenu,
  auditIssueCount,
}) => {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-zinc-800/90 bg-[#09090b]/95 backdrop-blur-sm px-4 lg:px-6 flex items-center justify-between gap-6">
      {/* Zone 1: Brand Title */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          aria-label="Toggle explorer sidebar"
          className="lg:hidden p-2 -ml-2 text-zinc-400 hover:text-zinc-100 rounded-md hover:bg-zinc-900 transition-colors"
        >
          <Menu className="w-4 h-4" aria-hidden="true" />
        </button>
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <span className="w-7 h-7 rounded-md bg-orange-500/15 border border-orange-500/30 flex items-center justify-center text-orange-400">
            <Terminal className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-zinc-100">
            MCP Studio
          </span>
        </div>
      </div>

      {/* Zone 2: Primary Navigation Tabs */}
      <nav aria-label="Workspace views" className="hidden md:flex items-center gap-1 h-full">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative h-full px-3.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                isActive ? 'text-zinc-100' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span>{item.label}</span>
              {item.id === 'auditor' && auditIssueCount > 0 && (
                <span className="font-mono text-[11px] tabular-nums text-amber-400">
                  {auditIssueCount}
                </span>
              )}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-2 right-2 h-[2px] bg-orange-500 rounded-full"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Primary Actions */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenReadme}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
          <span className="hidden sm:inline">GitHub README</span>
          <span className="sm:hidden">README</span>
        </button>
        <button
          type="button"
          onClick={onLoadSample}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 bg-orange-500 hover:bg-orange-400 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Database className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Load Sample Data</span>
        </button>
      </div>
    </header>
  );
};
