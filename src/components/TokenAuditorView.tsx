import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Minimize2,
} from 'lucide-react';
import type { TokenAuditReport } from '../types/mcp';
import type { SelectedEntity } from './SidebarExplorer';
import { formatBytes } from '../utils/mcpEngine';

interface TokenAuditorViewProps {
  audit: TokenAuditReport;
  onCompactVerbose: () => void;
  onJumpToEntity: (entity: SelectedEntity) => void;
}

export const TokenAuditorView: React.FC<TokenAuditorViewProps> = ({
  audit,
  onCompactVerbose,
  onJumpToEntity,
}) => {
  const [contextWindow, setContextWindow] = useState<'128k' | '200k'>('200k');

  const verboseIssuesCount = audit.issues.filter(
    (i) => i.code === 'VERBOSE_TOOL_DESCRIPTION' || i.code === 'VERBOSE_PARAM_DESCRIPTION'
  ).length;

  const potentialSavings = audit.issues.reduce(
    (sum, issue) => sum + (issue.estimatedSavingsTokens ?? 0),
    0
  );

  const percentUsed = contextWindow === '200k' ? audit.percentOf200k : audit.percentOf128k;
  const maxItemTokens = Math.max(1, ...audit.items.map((i) => i.totalTokens));

  return (
    <section aria-label="Token Overhead Auditor" className="h-full overflow-y-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-zinc-800/80">
        <div>
          <h1 className="text-base font-semibold text-zinc-100">Token Overhead Auditor</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Measures upfront system-prompt tokens consumed by your MCP server before the first user
            message.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center p-0.5 bg-zinc-900 border border-zinc-800 rounded-md">
            {(['128k', '200k'] as const).map((win) => (
              <button
                key={win}
                type="button"
                onClick={() => setContextWindow(win)}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  contextWindow === win
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {win} ctx
              </button>
            ))}
          </div>

          {verboseIssuesCount > 0 && (
            <button
              type="button"
              onClick={onCompactVerbose}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 bg-orange-500 hover:bg-orange-400 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Compact Verbose Descriptions</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-6 max-w-6xl space-y-8">
        {/* Top Summary Metrics Row (Flat hairline grid, zero nested cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-zinc-800/90 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-zinc-800/80 bg-[#0d0d10]">
          <div className="p-4">
            <div className="text-xs text-zinc-400">Upfront System Tokens</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-zinc-100">
              {audit.totalUpfrontTokens.toLocaleString()}
            </div>
            <div className="mt-1 text-xs font-mono tabular-nums text-zinc-500">
              {percentUsed}% of {contextWindow} window
            </div>
          </div>

          <div className="p-4">
            <div className="text-xs text-zinc-400">Tools vs Resources</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-zinc-100">
              {audit.toolsTokens}
              <span className="text-sm text-zinc-500 font-normal"> / {audit.resourcesTokens}</span>
            </div>
            <div className="mt-1 text-xs font-mono tabular-nums text-zinc-500">
              +{audit.protocolFramingTokens} protocol framing
            </div>
          </div>

          <div className="p-4">
            <div className="text-xs text-zinc-400">Serialized Schema Size</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-zinc-100">
              {formatBytes(audit.totalPayloadBytes)}
            </div>
            <div className="mt-1 text-xs text-zinc-500">
              Injected via MCP tools/list &amp; resources/list
            </div>
          </div>

          <div className="p-4">
            <div className="text-xs text-zinc-400">Potential Token Savings</div>
            <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-zinc-100">
              {potentialSavings > 0 ? `~${potentialSavings}` : '0'}
            </div>
            <div className="mt-1 text-xs text-zinc-500">
              {verboseIssuesCount > 0
                ? `${verboseIssuesCount} verbose description${verboseIssuesCount === 1 ? '' : 's'} detected`
                : 'Descriptions are concise'}
            </div>
          </div>
        </div>

        {/* Context Window Budget Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-300">
              Prompt Budget Share (Recommended MCP server cap: 1,200 tokens)
            </span>
            <span className="font-mono tabular-nums text-zinc-400">
              {audit.totalUpfrontTokens} / 1,200 target
            </span>
          </div>
          <div className="h-2 w-full bg-zinc-900 rounded-full overflow-hidden border border-zinc-800/80">
            <div
              className={`h-full transition-all duration-200 ${
                audit.totalUpfrontTokens > 1200
                  ? 'bg-amber-500'
                  : audit.health === 'error'
                    ? 'bg-rose-500'
                    : 'bg-orange-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(3, (audit.totalUpfrontTokens / 1200) * 100))}%` }}
            />
          </div>
        </div>

        {/* Audit Alerts */}
        <div className="space-y-3">
          <h2 className="text-xs font-semibold text-zinc-200">
            Diagnostics &amp; Verbosity Findings
          </h2>
          {audit.issues.length === 0 ? (
            <div className="flex items-center gap-2.5 px-4 py-3.5 rounded-lg border border-emerald-500/25 bg-emerald-950/15 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span>
                All tool and resource schemas pass naming, JSON validity, and prompt verbosity
                checks.
              </span>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-800/80 border border-zinc-800/90 rounded-lg bg-[#0d0d10]">
              {audit.issues.map((issue) => {
                const isError = issue.severity === 'error';
                return (
                  <li
                    key={issue.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {isError ? (
                        <AlertCircle
                          className="w-4 h-4 text-rose-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertTriangle
                          className="w-4 h-4 text-amber-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`font-semibold ${
                              isError ? 'text-rose-300' : 'text-amber-300'
                            }`}
                          >
                            {isError ? 'Error' : 'Verbose'}
                          </span>
                          <span className="text-zinc-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono text-zinc-100">{issue.targetName}</span>
                          {issue.estimatedSavingsTokens && (
                            <>
                              <span className="text-zinc-600" aria-hidden="true">
                                ·
                              </span>
                              <span className="font-mono text-emerald-400 tabular-nums">
                                save ~{issue.estimatedSavingsTokens} tok
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-xs text-zinc-300">{issue.message}</p>
                        <p className="text-xs text-zinc-500">{issue.suggestion}</p>
                      </div>
                    </div>

                    {issue.targetType !== 'server' && (
                      <button
                        type="button"
                        onClick={() =>
                          onJumpToEntity({
                            kind: issue.targetType === 'tool' ? 'tool' : 'resource',
                            id: issue.targetId,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0 self-start"
                      >
                        <span>Edit</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Per-Tool / Resource Breakdown Table */}
        <div className="space-y-3">
          <h2 className="text-xs font-semibold text-zinc-200">Per-Item Token Breakdown</h2>
          <div className="border border-zinc-800/90 rounded-lg overflow-x-auto bg-[#0d0d10]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-zinc-800/80 text-zinc-400">
                  <th className="py-2.5 px-4 font-medium">Name</th>
                  <th className="py-2.5 px-4 font-medium">Type</th>
                  <th className="py-2.5 px-4 font-medium text-right">Desc Chars</th>
                  <th className="py-2.5 px-4 font-medium text-right">Desc Tok</th>
                  <th className="py-2.5 px-4 font-medium text-right">Schema Tok</th>
                  <th className="py-2.5 px-4 font-medium text-right">Total Tok</th>
                  <th className="py-2.5 px-4 font-medium w-44">Relative Cost</th>
                  <th className="py-2.5 px-4 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {audit.items.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-zinc-900/50 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono text-zinc-100">
                      <button
                        type="button"
                        onClick={() => onJumpToEntity({ kind: item.kind, id: item.id })}
                        className="hover:text-orange-400 hover:underline underline-offset-4 text-left"
                      >
                        {item.name}
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-zinc-400 capitalize">{item.kind}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-zinc-300">
                      {item.descriptionChars}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-zinc-300">
                      {item.descriptionTokens}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right text-zinc-400">
                      {item.schemaTokens}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-right font-semibold text-zinc-100">
                      {item.totalTokens}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${
                            item.status === 'error'
                              ? 'bg-rose-500'
                              : item.status === 'verbose'
                                ? 'bg-amber-400'
                                : 'bg-orange-500/80'
                          }`}
                          style={{ width: `${Math.max(6, (item.totalTokens / maxItemTokens) * 100)}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-medium">
                      {item.status === 'error' ? (
                        <span className="text-rose-400">Error</span>
                      ) : item.status === 'verbose' ? (
                        <span className="text-amber-400">Verbose</span>
                      ) : (
                        <span className="text-emerald-400">Optimal</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
