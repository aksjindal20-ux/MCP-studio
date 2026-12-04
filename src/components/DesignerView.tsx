import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Code2,
  Play,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type {
  JsonSchemaType,
  McpResource,
  McpServerConfig,
  McpTool,
  ToolParameter,
} from '../types/mcp';
import type { SelectedEntity } from './SidebarExplorer';
import { buildMcpToolDefinition, estimateTokens } from '../utils/mcpEngine';
import { SyntaxCodeBlock } from './SyntaxCodeBlock';

interface DesignerViewProps {
  server: McpServerConfig;
  selected: SelectedEntity | null;
  onUpdateTool: (toolId: string, updated: McpTool) => void;
  onUpdateResource: (resourceId: string, updated: McpResource) => void;
  onReplaceServerFromRawJson: (raw: string) => { ok: boolean; error?: string };
  onAddTool: () => void;
  onTestInPlayground: (entity: SelectedEntity) => void;
  onCopyText: (text: string, label: string) => void;
}

const SCHEMA_TYPES: JsonSchemaType[] = [
  'string',
  'integer',
  'number',
  'boolean',
  'array',
  'object',
];

export const DesignerView: React.FC<DesignerViewProps> = ({
  server,
  selected,
  onUpdateTool,
  onUpdateResource,
  onReplaceServerFromRawJson,
  onAddTool,
  onTestInPlayground,
  onCopyText,
}) => {
  const [editorMode, setEditorMode] = useState<'form' | 'json'>('form');
  const [rawJsonDraft, setRawJsonDraft] = useState('');
  const [rawJsonError, setRawJsonError] = useState<string | null>(null);
  const [copiedSchema, setCopiedSchema] = useState(false);

  const selectedTool = useMemo(
    () => (selected?.kind === 'tool' ? server.tools.find((t) => t.id === selected.id) : undefined),
    [selected, server.tools]
  );

  const selectedResource = useMemo(
    () =>
      selected?.kind === 'resource'
        ? server.resources.find((r) => r.id === selected.id)
        : undefined,
    [selected, server.resources]
  );

  useEffect(() => {
    if (editorMode === 'json') {
      setRawJsonDraft(JSON.stringify(server, null, 2));
      setRawJsonError(null);
    }
  }, [editorMode, server]);

  const handleApplyRawJson = () => {
    const res = onReplaceServerFromRawJson(rawJsonDraft);
    if (!res.ok) {
      setRawJsonError(res.error || 'Invalid JSON manifest.');
    } else {
      setRawJsonError(null);
    }
  };

  const handleAddParam = (tool: McpTool) => {
    const newParam: ToolParameter = {
      id: `param-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `param_${tool.parameters.length + 1}`,
      type: 'string',
      description: 'Parameter description.',
      required: false,
      defaultValue: '',
    };
    onUpdateTool(tool.id, {
      ...tool,
      parameters: [...tool.parameters, newParam],
    });
  };

  const handleUpdateParam = (
    tool: McpTool,
    paramId: string,
    patch: Partial<ToolParameter>
  ) => {
    onUpdateTool(tool.id, {
      ...tool,
      parameters: tool.parameters.map((p) => (p.id === paramId ? { ...p, ...patch } : p)),
    });
  };

  const handleDeleteParam = (tool: McpTool, paramId: string) => {
    onUpdateTool(tool.id, {
      ...tool,
      parameters: tool.parameters.filter((p) => p.id !== paramId),
    });
  };

  const handleInsertVariable = (tool: McpTool, paramName: string) => {
    const token = `{{${paramName}}}`;
    const trimmed = tool.mockResponse.trim();
    const updated = trimmed ? `${tool.mockResponse}\n${token}` : JSON.stringify({ [paramName]: token }, null, 2);
    onUpdateTool(tool.id, { ...tool, mockResponse: updated });
  };

  if (editorMode === 'json') {
    return (
      <section aria-label="Raw JSON Server Editor" className="h-full flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-zinc-800/80">
          <div>
            <h1 className="text-base font-semibold text-zinc-100">Raw Server Manifest JSON</h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Edit the complete MCP server definition directly and apply changes locally.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center p-0.5 bg-zinc-900 border border-zinc-800 rounded-md">
              <button
                type="button"
                onClick={() => setEditorMode('form')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-400 hover:text-zinc-100 rounded transition-colors whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Visual Form</span>
              </button>
              <button
                type="button"
                onClick={() => setEditorMode('json')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-zinc-800 text-zinc-100 rounded transition-colors whitespace-nowrap shrink-0"
              >
                <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Raw JSON</span>
              </button>
            </div>
            <button
              type="button"
              onClick={handleApplyRawJson}
              className="px-3.5 py-1.5 text-xs font-semibold text-zinc-950 bg-orange-500 hover:bg-orange-400 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Apply JSON
            </button>
          </div>
        </div>

        <div className="flex-1 p-6 flex flex-col gap-3 min-h-0">
          {rawJsonError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-md border border-rose-500/40 bg-rose-950/30 text-xs text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{rawJsonError}</span>
            </div>
          )}
          <label htmlFor="raw-server-json-textarea" className="sr-only">
            Raw server JSON editor
          </label>
          <textarea
            id="raw-server-json-textarea"
            value={rawJsonDraft}
            onChange={(e) => {
              setRawJsonDraft(e.target.value);
              setRawJsonError(null);
            }}
            spellCheck={false}
            className="flex-1 w-full min-h-[420px] p-4 font-mono text-xs leading-6 text-zinc-100 bg-[#0c0c0f] border border-zinc-800 rounded-lg focus:border-orange-500 focus:outline-none resize-none"
          />
        </div>
      </section>
    );
  }

  if (!selectedTool && !selectedResource) {
    return (
      <section className="h-full flex flex-col items-center justify-center p-8 text-center">
        <div className="max-w-sm space-y-3">
          <h1 className="text-base font-semibold text-zinc-100">No tool or resource selected</h1>
          <p className="text-sm text-zinc-400">
            Pick an item from the Explorer sidebar or create a new MCP tool to define its JSON
            Schema and mock response.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onAddTool}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-zinc-950 bg-orange-500 hover:bg-orange-400 rounded-md transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Create First Tool</span>
            </button>
            <button
              type="button"
              onClick={() => setEditorMode('json')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors"
            >
              <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Open Raw JSON</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (selectedResource) {
    const descTokens = estimateTokens(selectedResource.description);
    return (
      <section aria-label="MCP Resource Designer" className="h-full overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-zinc-800/80">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <span>Resource Definition</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{selectedResource.mimeType}</span>
            </div>
            <h1 className="text-base font-semibold text-zinc-100 mt-0.5 truncate">
              {selectedResource.name || selectedResource.uri}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center p-0.5 bg-zinc-900 border border-zinc-800 rounded-md">
              <button
                type="button"
                onClick={() => setEditorMode('form')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-zinc-800 text-zinc-100 rounded whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Visual Form</span>
              </button>
              <button
                type="button"
                onClick={() => setEditorMode('json')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-400 hover:text-zinc-100 rounded whitespace-nowrap shrink-0"
              >
                <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Raw JSON</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => onTestInPlayground({ kind: 'resource', id: selectedResource.id })}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 bg-orange-500 hover:bg-orange-400 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Test Resource</span>
            </button>
          </div>
        </div>

        <div className="p-6 max-w-4xl space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="res-name" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Display Name
              </label>
              <input
                id="res-name"
                type="text"
                value={selectedResource.name}
                onChange={(e) =>
                  onUpdateResource(selectedResource.id, {
                    ...selectedResource,
                    name: e.target.value,
                  })
                }
                className="w-full h-9 px-3 text-sm text-zinc-100 bg-[#111115] border border-zinc-800 rounded-md focus:border-orange-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="res-mime" className="block text-xs font-medium text-zinc-300 mb-1.5">
                MIME Type
              </label>
              <select
                id="res-mime"
                value={selectedResource.mimeType}
                onChange={(e) =>
                  onUpdateResource(selectedResource.id, {
                    ...selectedResource,
                    mimeType: e.target.value,
                  })
                }
                className="w-full h-9 px-3 text-xs font-mono text-zinc-100 bg-[#111115] border border-zinc-800 rounded-md focus:border-orange-500 focus:outline-none"
              >
                <option value="application/json">application/json</option>
                <option value="text/plain">text/plain</option>
                <option value="text/markdown">text/markdown</option>
                <option value="text/csv">text/csv</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="res-uri" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Resource URI
            </label>
            <input
              id="res-uri"
              type="text"
              value={selectedResource.uri}
              onChange={(e) =>
                onUpdateResource(selectedResource.id, {
                  ...selectedResource,
                  uri: e.target.value,
                })
              }
              placeholder="postgres://analytics/public/tables"
              className="w-full h-9 px-3 text-xs font-mono text-zinc-100 bg-[#111115] border border-zinc-800 rounded-md focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="res-desc" className="text-xs font-medium text-zinc-300">
                Description
              </label>
              <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                {selectedResource.description.length} chars · ~{descTokens} tok
              </span>
            </div>
            <textarea
              id="res-desc"
              rows={2}
              value={selectedResource.description}
              onChange={(e) =>
                onUpdateResource(selectedResource.id, {
                  ...selectedResource,
                  description: e.target.value,
                })
              }
              className="w-full p-3 text-sm text-zinc-100 bg-[#111115] border border-zinc-800 rounded-md focus:border-orange-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="res-content" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Mock Resource Content (returned on resources/read)
            </label>
            <textarea
              id="res-content"
              rows={10}
              spellCheck={false}
              value={selectedResource.mockContent}
              onChange={(e) =>
                onUpdateResource(selectedResource.id, {
                  ...selectedResource,
                  mockContent: e.target.value,
                })
              }
              className="w-full p-3 font-mono text-xs leading-6 text-zinc-100 bg-[#0c0c0f] border border-zinc-800 rounded-md focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>
      </section>
    );
  }

  // Tool Designer View
  const tool = selectedTool!;
  const liveSchemaJson = JSON.stringify(buildMcpToolDefinition(tool), null, 2);
  const descTokens = estimateTokens(tool.description);
  const isVerbose = tool.description.length > 180;

  return (
    <section aria-label="MCP Tool Designer" className="h-full overflow-y-auto">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-zinc-800/80">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <span>Tool Schema Designer</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {tool.parameters.length} param{tool.parameters.length === 1 ? '' : 's'}
            </span>
          </div>
          <h1 className="text-base font-semibold font-mono text-zinc-100 mt-0.5 truncate">
            {tool.name || 'unnamed_tool'}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center p-0.5 bg-zinc-900 border border-zinc-800 rounded-md">
            <button
              type="button"
              onClick={() => setEditorMode('form')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-zinc-800 text-zinc-100 rounded whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Visual Form</span>
            </button>
            <button
              type="button"
              onClick={() => setEditorMode('json')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-400 hover:text-zinc-100 rounded whitespace-nowrap shrink-0"
            >
              <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Raw JSON</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => onTestInPlayground({ kind: 'tool', id: tool.id })}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 bg-orange-500 hover:bg-orange-400 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Test in Playground</span>
          </button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-zinc-800/80">
        {/* Left: Form Editor */}
        <div className="xl:col-span-7 p-6 space-y-6">
          {/* Identity & Description */}
          <div className="space-y-4">
            <div>
              <label htmlFor="tool-name-input" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Tool Name
              </label>
              <input
                id="tool-name-input"
                type="text"
                value={tool.name}
                onChange={(e) => onUpdateTool(tool.id, { ...tool, name: e.target.value })}
                placeholder="query_readonly"
                className="w-full h-9 px-3 text-sm font-mono text-zinc-100 bg-[#111115] border border-zinc-800 rounded-md focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="tool-desc-input" className="text-xs font-medium text-zinc-300">
                  Tool Description
                </label>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isVerbose ? 'text-amber-400' : 'text-zinc-500'
                  }`}
                >
                  {tool.description.length} chars · ~{descTokens} tok
                </span>
              </div>
              <textarea
                id="tool-desc-input"
                rows={3}
                value={tool.description}
                onChange={(e) => onUpdateTool(tool.id, { ...tool, description: e.target.value })}
                placeholder="Describe when and how the model should invoke this tool..."
                className="w-full p-3 text-sm leading-relaxed text-zinc-100 bg-[#111115] border border-zinc-800 rounded-md focus:border-orange-500 focus:outline-none"
              />
              {isVerbose && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-400">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Over 180 chars — verbose tool descriptions inflate every system prompt.
                  </span>
                </p>
              )}
            </div>
          </div>

          {/* Input Schema Parameters */}
          <div className="pt-2 border-t border-zinc-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xs font-semibold text-zinc-200">Input Schema Parameters</h2>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Auto-generates the JSON Schema sent in MCP tools/list and powers Playground forms.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleAddParam(tool)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Parameter</span>
              </button>
            </div>

            {tool.parameters.length === 0 ? (
              <div className="py-6 px-4 text-center border border-dashed border-zinc-800 rounded-md text-xs text-zinc-500">
                No input parameters. This tool accepts an empty argument object.
              </div>
            ) : (
              <div className="divide-y divide-zinc-800/70 border border-zinc-800/90 rounded-lg bg-[#0c0c0f]">
                {tool.parameters.map((param) => (
                  <div key={param.id} className="p-3.5 space-y-2.5">
                    <div className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-5 sm:col-span-4">
                        <label htmlFor={`param-name-${param.id}`} className="sr-only">
                          Parameter name
                        </label>
                        <input
                          id={`param-name-${param.id}`}
                          type="text"
                          value={param.name}
                          onChange={(e) =>
                            handleUpdateParam(tool, param.id, { name: e.target.value })
                          }
                          placeholder="param_name"
                          className="w-full h-8 px-2.5 text-xs font-mono text-zinc-100 bg-[#141418] border border-zinc-800 rounded focus:border-orange-500 focus:outline-none"
                        />
                      </div>

                      <div className="col-span-4 sm:col-span-3">
                        <label htmlFor={`param-type-${param.id}`} className="sr-only">
                          Parameter type
                        </label>
                        <select
                          id={`param-type-${param.id}`}
                          value={param.type}
                          onChange={(e) =>
                            handleUpdateParam(tool, param.id, {
                              type: e.target.value as JsonSchemaType,
                            })
                          }
                          className="w-full h-8 px-2 text-xs font-mono text-zinc-200 bg-[#141418] border border-zinc-800 rounded focus:border-orange-500 focus:outline-none"
                        >
                          {SCHEMA_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="col-span-2 sm:col-span-3 flex items-center">
                        <label className="inline-flex items-center gap-1.5 text-xs text-zinc-300 select-none cursor-pointer">
                          <input
                            type="checkbox"
                            checked={param.required}
                            onChange={(e) =>
                              handleUpdateParam(tool, param.id, { required: e.target.checked })
                            }
                            className="rounded border-zinc-700 bg-zinc-900 accent-orange-500"
                          />
                          <span className="hidden sm:inline">Required</span>
                          <span className="sm:hidden">Req</span>
                        </label>
                      </div>

                      <div className="col-span-1 sm:col-span-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleDeleteParam(tool, param.id)}
                          aria-label={`Remove parameter ${param.name}`}
                          className="p-1.5 text-zinc-500 hover:text-rose-400 rounded hover:bg-zinc-900 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <div className="sm:col-span-7">
                        <label htmlFor={`param-desc-${param.id}`} className="sr-only">
                          Parameter description
                        </label>
                        <input
                          id={`param-desc-${param.id}`}
                          type="text"
                          value={param.description}
                          onChange={(e) =>
                            handleUpdateParam(tool, param.id, { description: e.target.value })
                          }
                          placeholder="Concise parameter description..."
                          className="w-full h-8 px-2.5 text-xs text-zinc-300 bg-[#111115] border border-zinc-800/80 rounded focus:border-orange-500 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-5">
                        <label htmlFor={`param-def-${param.id}`} className="sr-only">
                          Default value
                        </label>
                        <input
                          id={`param-def-${param.id}`}
                          type="text"
                          value={param.defaultValue ?? ''}
                          onChange={(e) =>
                            handleUpdateParam(tool, param.id, { defaultValue: e.target.value })
                          }
                          placeholder="Default value (optional)"
                          className="w-full h-8 px-2.5 text-xs font-mono text-zinc-300 bg-[#111115] border border-zinc-800/80 rounded focus:border-orange-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    {param.type === 'string' && (
                      <div>
                        <label htmlFor={`param-enum-${param.id}`} className="sr-only">
                          Allowed enum values comma separated
                        </label>
                        <input
                          id={`param-enum-${param.id}`}
                          type="text"
                          value={param.enumValues?.join(', ') ?? ''}
                          onChange={(e) => {
                            const vals = e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean);
                            handleUpdateParam(tool, param.id, {
                              enumValues: vals.length > 0 ? vals : undefined,
                            });
                          }}
                          placeholder="Allowed enum values, comma-separated (optional)"
                          className="w-full h-7 px-2.5 text-[11px] font-mono text-zinc-400 bg-[#111115] border border-zinc-800/70 rounded focus:border-orange-500 focus:outline-none"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Mock Response Editor */}
          <div className="pt-2 border-t border-zinc-800/80 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label htmlFor="mock-response-editor" className="text-xs font-semibold text-zinc-200">
                  Simulated Mock Response
                </label>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Supports dynamic interpolation via <code className="font-mono text-zinc-300">{'{{param}}'}</code>.
                </p>
              </div>
              {tool.parameters.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {tool.parameters.slice(0, 4).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleInsertVariable(tool, p.name)}
                      className="px-2 py-0.5 text-[11px] font-mono text-zinc-300 hover:text-orange-300 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded transition-colors"
                    >
                      +{`{{${p.name}}}`}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <textarea
              id="mock-response-editor"
              rows={8}
              spellCheck={false}
              value={tool.mockResponse}
              onChange={(e) => onUpdateTool(tool.id, { ...tool, mockResponse: e.target.value })}
              className="w-full p-3 font-mono text-xs leading-6 text-zinc-100 bg-[#0c0c0f] border border-zinc-800 rounded-lg focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Right: Live MCP JSON Schema Output */}
        <div className="xl:col-span-5 p-6 bg-[#0a0a0d] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-zinc-200">Live MCP tools/list Entry</h2>
            <span className="font-mono text-[11px] tabular-nums text-zinc-500">
              ~{estimateTokens(liveSchemaJson)} tokens
            </span>
          </div>

          <SyntaxCodeBlock
            code={liveSchemaJson}
            language="json"
            title={`${tool.name || 'tool'}.schema.json`}
            subtitle="JSON Schema Draft-07"
            copied={copiedSchema}
            onCopy={() => {
              onCopyText(liveSchemaJson, 'Tool schema copied');
              setCopiedSchema(true);
              setTimeout(() => setCopiedSchema(false), 1800);
            }}
            maxHeightClass="max-h-[540px]"
          />
        </div>
      </div>
    </section>
  );
};
