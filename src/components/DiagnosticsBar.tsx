import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { McpServerConfig, TokenAuditReport, WorkspaceTab } from '../types/mcp';
import { formatBytes } from '../utils/mcpEngine';

interface DiagnosticsBarProps {
  server: McpServerConfig;
  audit: TokenAuditReport;
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
}

export const DiagnosticsBar: React.FC<DiagnosticsBarProps> = ({
  server,
  audit,
  activeTab,
  onSelectTab,
}) => {
  const statusConfig =
    audit.health === 'error'
      ? {
          icon: AlertCircle,
          color: 'text-rose-400',
          label: `${audit.issues.filter((i) => i.severity === 'error').length} Schema Error${
            audit.issues.filter((i) => i.severity === 'error').length === 1 ? '' : 's'
          }`,
        }
      : audit.health === 'warning'
        ? {
            icon: AlertTriangle,
            color: 'text-amber-400',
            label: `${audit.issues.length} Verbosity Warning${audit.issues.length === 1 ? '' : 's'}`,
          }
        : {
            icon: CheckCircle2,
            color: 'text-emerald-400',
            label: 'Schema Optimal',
          };

  const StatusIcon = statusConfig.icon;

  return (
    <div
      aria-label="Live server diagnostics"
      className="border-b border-zinc-800/80 bg-[#0d0d10] px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs"
    >
      {/* Mobile tab switcher */}
      <div className="flex md:hidden items-center gap-1 w-full pb-2 mb-1 border-b border-zinc-800/70 overflow-x-auto">
        {(
          [
            ['designer', 'Designer'],
            ['playground', 'Playground'],
            ['auditor', 'Auditor'],
            ['export', 'Export'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => onSelectTab(id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              activeTab === id
                ? 'bg-zinc-800 text-zinc-100'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Server & Schema Counters */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-zinc-400">
        <div className="flex items-center gap-2">
          <span className="text-zinc-500">Server</span>
          <span className="font-mono text-zinc-100 font-medium">{server.name || 'unnamed'}</span>
          <span className="text-zinc-600" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-zinc-400">{server.transport}</span>
        </div>

        <span className="hidden sm:inline text-zinc-700" aria-hidden="true">
          |
        </span>

        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span>
            <strong className="text-zinc-100 font-medium">{server.tools.length}</strong>{' '}
            <span className="text-zinc-500">tools</span>
          </span>
          <span className="text-zinc-700" aria-hidden="true">
            ·
          </span>
          <span>
            <strong className="text-zinc-100 font-medium">{server.resources.length}</strong>{' '}
            <span className="text-zinc-500">resources</span>
          </span>
        </div>
      </div>

      {/* Live Token Footprint, Payload Size & Validation Status */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <div className="flex items-center gap-1.5 font-mono tabular-nums">
          <span className="text-zinc-500">System Prompt:</span>
          <span
            data-testid="diag-total-tokens"
            className={`font-semibold ${
              audit.totalUpfrontTokens > 1200 ? 'text-amber-300' : 'text-zinc-100'
            }`}
          >
            ~{audit.totalUpfrontTokens.toLocaleString()} tok
          </span>
          <span className="text-zinc-500">({audit.percentOf200k}% of 200k)</span>
        </div>

        <span className="hidden sm:inline text-zinc-700" aria-hidden="true">
          ·
        </span>

        <div className="flex items-center gap-1.5 font-mono tabular-nums">
          <span className="text-zinc-500">Payload:</span>
          <span data-testid="diag-payload-size" className="text-zinc-200">
            {formatBytes(audit.totalPayloadBytes)}
          </span>
        </div>

        <span className="hidden sm:inline text-zinc-700" aria-hidden="true">
          ·
        </span>

        <button
          type="button"
          onClick={() => onSelectTab('auditor')}
          className={`inline-flex items-center gap-1.5 font-medium hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${statusConfig.color}`}
        >
          <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{statusConfig.label}</span>
        </button>
      </div>
    </div>
  );
};
