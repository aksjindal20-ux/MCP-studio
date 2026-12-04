import React, { useState } from 'react';
import {
  FileJson,
  FolderOpen,
  Layers,
  Plus,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import type { McpServerConfig, TokenAuditReport } from '../types/mcp';
import { SERVER_TEMPLATES } from '../data/templates';

export type SelectedEntity =
  | { kind: 'tool'; id: string }
  | { kind: 'resource'; id: string };

interface SidebarExplorerProps {
  server: McpServerConfig;
  audit: TokenAuditReport;
  selected: SelectedEntity | null;
  activeTemplateId: string;
  onSelectEntity: (entity: SelectedEntity) => void;
  onAddTool: () => void;
  onDeleteTool: (id: string) => void;
  onAddResource: () => void;
  onDeleteResource: (id: string) => void;
  onSelectTemplate: (templateId: string) => void;
  onUpdateServerMeta: (patch: Partial<Pick<McpServerConfig, 'name' | 'version' | 'transport'>>) => void;
  onOpenImportModal: () => void;
  onDropJsonFile: (text: string, filename: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const SidebarExplorer: React.FC<SidebarExplorerProps> = ({
  server,
  audit,
  selected,
  activeTemplateId,
  onSelectEntity,
  onAddTool,
  onDeleteTool,
  onAddResource,
  onDeleteResource,
  onSelectTemplate,
  onUpdateServerMeta,
  onOpenImportModal,
  onDropJsonFile,
  mobileOpen,
  onCloseMobile,
}) => {
  const [isDragging, setIsDragging] = useState(false);

  const tokenById = new Map(audit.items.map((item) => [item.id, item]));

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const text = await file.text();
    onDropJsonFile(text, file.name);
  };

  const sidebarContent = (
    <aside
      aria-label="MCP Server Explorer"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`w-[272px] shrink-0 border-r border-zinc-800/90 bg-[#0c0c0f] flex flex-col h-full overflow-hidden transition-colors ${
        isDragging ? 'ring-2 ring-inset ring-orange-500/70 bg-orange-950/15' : ''
      }`}
    >
      {/* Mobile Header */}
      <div className="flex lg:hidden items-center justify-between px-4 py-3 border-b border-zinc-800">
        <span className="text-xs font-semibold text-zinc-200">Server Explorer</span>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close explorer sidebar"
          className="p-1 text-zinc-400 hover:text-zinc-100 rounded"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Template Switcher & Import */}
      <div className="p-4 border-b border-zinc-800/80 space-y-3">
        <div>
          <label
            htmlFor="template-selector"
            className="block text-[11px] font-medium text-zinc-400 mb-1.5"
          >
            Starter Template
          </label>
          <select
            id="template-selector"
            value={activeTemplateId}
            onChange={(e) => onSelectTemplate(e.target.value)}
            className="w-full h-8 px-2.5 text-xs font-medium text-zinc-100 bg-[#141418] border border-zinc-800 rounded-md focus:border-orange-500 focus:outline-none"
          >
            {SERVER_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.label}
              </option>
            ))}
            {activeTemplateId === 'custom' && <option value="custom">Custom / Imported Server</option>}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="server-name-input" className="block text-[11px] text-zinc-500 mb-1">
              Server Slug
            </label>
            <input
              id="server-name-input"
              type="text"
              value={server.name}
              onChange={(e) => onUpdateServerMeta({ name: e.target.value })}
              placeholder="my-mcp-server"
              className="w-full h-8 px-2 text-xs font-mono text-zinc-100 bg-[#141418] border border-zinc-800 rounded-md focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="server-transport-select" className="block text-[11px] text-zinc-500 mb-1">
              Transport
            </label>
            <select
              id="server-transport-select"
              value={server.transport}
              onChange={(e) =>
                onUpdateServerMeta({ transport: e.target.value as 'stdio' | 'http' })
              }
              className="w-full h-8 px-2 text-xs font-mono text-zinc-100 bg-[#141418] border border-zinc-800 rounded-md focus:border-orange-500 focus:outline-none"
            >
              <option value="stdio">stdio</option>
              <option value="http">http</option>
            </select>
          </div>
        </div>
      </div>

      {/* Scrollable Tools & Resources Lists */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {/* Tools Section */}
        <div>
          <div className="flex items-center justify-between px-1.5 mb-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
              <Wrench className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
              <span>Tools</span>
              <span className="font-mono text-zinc-500 tabular-nums">{server.tools.length}</span>
            </span>
            <button
              type="button"
              onClick={onAddTool}
              aria-label="Add new MCP tool"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:text-white hover:bg-zinc-800/80 rounded transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              <span>New Tool</span>
            </button>
          </div>

          {server.tools.length === 0 ? (
            <p className="px-2 py-3 text-xs text-zinc-500">
              No tools yet. Add one or load a template.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {server.tools.map((tool) => {
                const isSelected = selected?.kind === 'tool' && selected.id === tool.id;
                const metrics = tokenById.get(tool.id);
                return (
                  <li key={tool.id} className="group relative flex items-center">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectEntity({ kind: 'tool', id: tool.id });
                        onCloseMobile();
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-md transition-colors flex items-center justify-between gap-2 pr-8 ${
                        isSelected
                          ? 'bg-zinc-800/90 text-zinc-100'
                          : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/70'
                      }`}
                    >
                      <span className="font-mono text-xs truncate">
                        {tool.name || '(unnamed_tool)'}
                      </span>
                      <span
                        className={`font-mono text-[11px] tabular-nums shrink-0 ${
                          metrics?.status === 'error'
                            ? 'text-rose-400'
                            : metrics?.status === 'verbose'
                              ? 'text-amber-400'
                              : 'text-zinc-500'
                        }`}
                      >
                        {metrics?.totalTokens ?? 0}t
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteTool(tool.id);
                      }}
                      aria-label={`Delete tool ${tool.name || 'unnamed'}`}
                      className="absolute right-1.5 p-1 text-zinc-500 hover:text-rose-400 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Resources Section */}
        <div>
          <div className="flex items-center justify-between px-1.5 mb-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
              <Layers className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
              <span>Resources</span>
              <span className="font-mono text-zinc-500 tabular-nums">
                {server.resources.length}
              </span>
            </span>
            <button
              type="button"
              onClick={onAddResource}
              aria-label="Add new MCP resource"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-zinc-300 hover:text-white hover:bg-zinc-800/80 rounded transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              <span>New Resource</span>
            </button>
          </div>

          {server.resources.length === 0 ? (
            <p className="px-2 py-2 text-xs text-zinc-500">No resources configured.</p>
          ) : (
            <ul className="space-y-0.5">
              {server.resources.map((res) => {
                const isSelected = selected?.kind === 'resource' && selected.id === res.id;
                const metrics = tokenById.get(res.id);
                return (
                  <li key={res.id} className="group relative flex items-center">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectEntity({ kind: 'resource', id: res.id });
                        onCloseMobile();
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-md transition-colors flex items-center justify-between gap-2 pr-8 ${
                        isSelected
                          ? 'bg-zinc-800/90 text-zinc-100'
                          : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/70'
                      }`}
                    >
                      <span className="text-xs truncate">{res.name || res.uri}</span>
                      <span className="font-mono text-[11px] tabular-nums text-zinc-500 shrink-0">
                        {metrics?.totalTokens ?? 0}t
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteResource(res.id);
                      }}
                      aria-label={`Delete resource ${res.name || res.uri}`}
                      className="absolute right-1.5 p-1 text-zinc-500 hover:text-rose-400 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Bottom Import Dropzone Trigger */}
      <div className="p-3 border-t border-zinc-800/80">
        <button
          type="button"
          onClick={onOpenImportModal}
          className="w-full px-3 py-2.5 rounded-md border border-dashed border-zinc-700 hover:border-orange-500/70 bg-[#111115] hover:bg-zinc-900/80 transition-colors flex items-center justify-center gap-2 text-xs font-medium text-zinc-300"
        >
          {isDragging ? (
            <>
              <FolderOpen className="w-3.5 h-3.5 text-orange-400" aria-hidden="true" />
              <span className="text-orange-300">Drop JSON file to import</span>
            </>
          ) : (
            <>
              <Upload className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
              <span>Import or Drop JSON</span>
              <FileJson className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full">{sidebarContent}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
