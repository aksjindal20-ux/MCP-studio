import React, { useMemo, useState } from 'react';
import { Download, FileCode2, Plus, Trash2 } from 'lucide-react';
import type { ExportClient, McpServerConfig } from '../types/mcp';
import {
  generateClaudeCodeCommand,
  generateClaudeDesktopConfig,
  generateCursorConfig,
  generateTypeScriptServerCode,
  generateWindsurfConfig,
} from '../utils/configExporters';
import { SyntaxCodeBlock } from './SyntaxCodeBlock';

interface ExportConfigViewProps {
  server: McpServerConfig;
  onUpdateServer: (patch: Partial<McpServerConfig>) => void;
  onCopyText: (text: string, label: string) => void;
  onDownloadFile: (filename: string, content: string, mime: string) => void;
}

const CLIENT_TABS: Array<{
  id: ExportClient;
  label: string;
  fileHint: string;
  language: 'bash' | 'json' | 'typescript';
}> = [
  { id: 'claude-code', label: 'Claude Code CLI', fileHint: 'Terminal command', language: 'bash' },
  {
    id: 'claude-desktop',
    label: 'Claude Desktop',
    fileHint: 'claude_desktop_config.json',
    language: 'json',
  },
  { id: 'cursor', label: 'Cursor', fileHint: '.cursor/mcp.json', language: 'json' },
  {
    id: 'windsurf',
    label: 'Windsurf',
    fileHint: '~/.codeium/windsurf/mcp_config.json',
    language: 'json',
  },
  {
    id: 'typescript-server',
    label: 'Node.js / TS Server',
    fileHint: 'server.ts',
    language: 'typescript',
  },
];

export const ExportConfigView: React.FC<ExportConfigViewProps> = ({
  server,
  onUpdateServer,
  onCopyText,
  onDownloadFile,
}) => {
  const [activeClient, setActiveClient] = useState<ExportClient>('claude-code');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const generated = useMemo(() => {
    switch (activeClient) {
      case 'claude-code':
        return generateClaudeCodeCommand(server);
      case 'claude-desktop':
        return generateClaudeDesktopConfig(server);
      case 'cursor':
        return generateCursorConfig(server);
      case 'windsurf':
        return generateWindsurfConfig(server);
      case 'typescript-server':
        return generateTypeScriptServerCode(server);
    }
  }, [activeClient, server]);

  const activeMeta = CLIENT_TABS.find((t) => t.id === activeClient)!;

  const handleCopy = () => {
    onCopyText(generated, `${activeMeta.label} snippet copied`);
    setCopiedId(activeClient);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleDownloadTs = () => {
    const code = generateTypeScriptServerCode(server);
    onDownloadFile(`${server.name || 'mcp'}-server.ts`, code, 'text/typescript');
  };

  const handleDownloadManifest = () => {
    onDownloadFile(
      `${server.name || 'mcp-studio'}-manifest.json`,
      JSON.stringify(server, null, 2),
      'application/json'
    );
  };

  const handleAddEnv = () => {
    onUpdateServer({
      env: [
        ...server.env,
        { id: `env-${Date.now()}`, key: 'API_KEY', value: 'replace_me' },
      ],
    });
  };

  return (
    <section aria-label="Universal Config Exporter" className="h-full overflow-y-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-zinc-800/80">
        <div>
          <h1 className="text-base font-semibold text-zinc-100">Universal Config Exporter</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Generate client snippets for Claude Code, Claude Desktop, Cursor, Windsurf, and a
            runnable TypeScript server.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleDownloadManifest}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Manifest JSON</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadTs}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 bg-orange-500 hover:bg-orange-400 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download server.ts</span>
          </button>
        </div>
      </div>

      <div className="p-6 max-w-6xl space-y-6">
        {/* Runtime Launch & Environment Settings */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-6 border-b border-zinc-800/80">
          <div className="lg:col-span-6 space-y-4">
            <h2 className="text-xs font-semibold text-zinc-200">Runtime Connection</h2>
            {server.transport === 'stdio' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="export-cmd" className="block text-[11px] text-zinc-400 mb-1">
                    Command
                  </label>
                  <input
                    id="export-cmd"
                    type="text"
                    value={server.command}
                    onChange={(e) => onUpdateServer({ command: e.target.value })}
                    className="w-full h-9 px-3 text-xs font-mono text-zinc-100 bg-[#111115] border border-zinc-800 rounded-md focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="export-args" className="block text-[11px] text-zinc-400 mb-1">
                    Arguments (space-separated)
                  </label>
                  <input
                    id="export-args"
                    type="text"
                    value={server.args.join(' ')}
                    onChange={(e) =>
                      onUpdateServer({
                        args: e.target.value.trim() ? e.target.value.trim().split(/\s+/) : [],
                      })
                    }
                    className="w-full h-9 px-3 text-xs font-mono text-zinc-100 bg-[#111115] border border-zinc-800 rounded-md focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="export-url" className="block text-[11px] text-zinc-400 mb-1">
                  Streamable HTTP Endpoint URL
                </label>
                <input
                  id="export-url"
                  type="text"
                  value={server.url}
                  onChange={(e) => onUpdateServer({ url: e.target.value })}
                  className="w-full h-9 px-3 text-xs font-mono text-zinc-100 bg-[#111115] border border-zinc-800 rounded-md focus:border-orange-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold text-zinc-200">Environment Variables</h2>
              <button
                type="button"
                onClick={handleAddEnv}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded transition-colors"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                <span>Add Env</span>
              </button>
            </div>
            {server.env.length === 0 ? (
              <p className="text-xs text-zinc-500">No environment variables configured.</p>
            ) : (
              <div className="space-y-2">
                {server.env.map((envItem) => (
                  <div key={envItem.id} className="flex items-center gap-2">
                    <input
                      aria-label="Environment variable key"
                      type="text"
                      value={envItem.key}
                      onChange={(e) =>
                        onUpdateServer({
                          env: server.env.map((item) =>
                            item.id === envItem.id ? { ...item, key: e.target.value } : item
                          ),
                        })
                      }
                      placeholder="KEY"
                      className="w-40 h-8 px-2.5 text-xs font-mono text-zinc-100 bg-[#111115] border border-zinc-800 rounded focus:border-orange-500 focus:outline-none"
                    />
                    <input
                      aria-label="Environment variable value"
                      type="text"
                      value={envItem.value}
                      onChange={(e) =>
                        onUpdateServer({
                          env: server.env.map((item) =>
                            item.id === envItem.id ? { ...item, value: e.target.value } : item
                          ),
                        })
                      }
                      placeholder="value"
                      className="flex-1 h-8 px-2.5 text-xs font-mono text-zinc-300 bg-[#111115] border border-zinc-800 rounded focus:border-orange-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label={`Remove environment variable ${envItem.key}`}
                      onClick={() =>
                        onUpdateServer({
                          env: server.env.filter((item) => item.id !== envItem.id),
                        })
                      }
                      className="p-1.5 text-zinc-500 hover:text-rose-400 rounded hover:bg-zinc-900 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Target Client Tabs */}
        <div className="space-y-4">
          <div
            role="tablist"
            aria-label="MCP Client Config Targets"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#111115] border border-zinc-800/90 rounded-lg w-fit"
          >
            {CLIENT_TABS.map((tab) => {
              const isActive = activeClient === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveClient(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-zinc-800 text-zinc-100'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <SyntaxCodeBlock
            code={generated}
            language={activeMeta.language}
            title={activeMeta.fileHint}
            subtitle={activeMeta.label}
            copied={copiedId === activeClient}
            onCopy={handleCopy}
            onDownload={() => {
              const ext =
                activeMeta.language === 'typescript'
                  ? `${server.name || 'mcp'}-server.ts`
                  : activeMeta.language === 'bash'
                    ? `${server.name || 'mcp'}-install.sh`
                    : `${activeClient}-mcp.json`;
              onDownloadFile(ext, generated, 'text/plain');
            }}
            downloadLabel={activeMeta.language === 'typescript' ? 'Download server.ts' : 'Download'}
            maxHeightClass="max-h-[500px]"
          />
        </div>
      </div>
    </section>
  );
};
