import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  McpServerConfig,
  PlaygroundExecution,
} from '../types/mcp';
import type { SelectedEntity } from './SidebarExplorer';
import {
  executeMockResourceRead,
  executeMockToolCall,
  formatBytes,
  validateToolArguments,
} from '../utils/mcpEngine';
import { SyntaxCodeBlock } from './SyntaxCodeBlock';

interface PlaygroundViewProps {
  server: McpServerConfig;
  selected: SelectedEntity | null;
  onSelectEntity: (entity: SelectedEntity) => void;
  onCopyText: (text: string, label: string) => void;
  onDownloadFile: (filename: string, content: string, mime: string) => void;
}

export const PlaygroundView: React.FC<PlaygroundViewProps> = ({
  server,
  selected,
  onSelectEntity,
  onCopyText,
  onDownloadFile,
}) => {
  const [formValues, setFormValues] = useState<Record<string, string | boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [history, setHistory] = useState<PlaygroundExecution[]>([]);
  const [activeExecId, setActiveExecId] = useState<string | null>(null);
  const [payloadTab, setPayloadTab] = useState<'response' | 'request' | 'split'>('split');
  const [requestSeq, setRequestSeq] = useState(1);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activeTarget = useMemo<SelectedEntity | null>(() => {
    if (selected?.kind === 'tool' && server.tools.some((t) => t.id === selected.id)) {
      return selected;
    }
    if (selected?.kind === 'resource' && server.resources.some((r) => r.id === selected.id)) {
      return selected;
    }
    if (server.tools[0]) return { kind: 'tool', id: server.tools[0].id };
    if (server.resources[0]) return { kind: 'resource', id: server.resources[0].id };
    return null;
  }, [selected, server.tools, server.resources]);

  const activeTool = useMemo(
    () =>
      activeTarget?.kind === 'tool'
        ? server.tools.find((t) => t.id === activeTarget.id)
        : undefined,
    [activeTarget, server.tools]
  );

  const activeResource = useMemo(
    () =>
      activeTarget?.kind === 'resource'
        ? server.resources.find((r) => r.id === activeTarget.id)
        : undefined,
    [activeTarget, server.resources]
  );

  // Seed default form inputs whenever active tool changes
  useEffect(() => {
    if (!activeTool) {
      setFormValues({});
      setFieldErrors({});
      return;
    }
    const defaults: Record<string, string | boolean> = {};
    for (const p of activeTool.parameters) {
      if (p.type === 'boolean') {
        defaults[p.name] = p.defaultValue === 'true';
      } else {
        defaults[p.name] = p.defaultValue ?? '';
      }
    }
    setFormValues(defaults);
    setFieldErrors({});
  }, [activeTool?.id]);

  const activeExecution = useMemo(
    () => history.find((h) => h.id === activeExecId) ?? history[0] ?? null,
    [history, activeExecId]
  );

  const handleResetDefaults = () => {
    if (!activeTool) return;
    const defaults: Record<string, string | boolean> = {};
    for (const p of activeTool.parameters) {
      defaults[p.name] = p.type === 'boolean' ? p.defaultValue === 'true' : p.defaultValue ?? '';
    }
    setFormValues(defaults);
    setFieldErrors({});
  };

  const handleExecute = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTool) {
      const validation = validateToolArguments(activeTool, formValues);
      if (!validation.valid) {
        setFieldErrors(validation.errors);
        return;
      }
      setFieldErrors({});
      const nextId = requestSeq;
      setRequestSeq((n) => n + 1);
      const execution = executeMockToolCall(activeTool, validation.coercedArgs, nextId);
      setHistory((prev) => [execution, ...prev].slice(0, 15));
      setActiveExecId(execution.id);
      return;
    }

    if (activeResource) {
      const nextId = requestSeq;
      setRequestSeq((n) => n + 1);
      const execution = executeMockResourceRead(activeResource, nextId);
      setHistory((prev) => [execution, ...prev].slice(0, 15));
      setActiveExecId(execution.id);
    }
  };

  const triggerCopy = (key: string, text: string, label: string) => {
    onCopyText(text, label);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const selectValue = activeTarget ? `${activeTarget.kind}:${activeTarget.id}` : '';

  return (
    <section aria-label="Interactive Tool Call Playground" className="h-full flex flex-col">
      {/* Top Request Bar (Postman-style) */}
      <form
        onSubmit={handleExecute}
        className="px-6 py-4 border-b border-zinc-800/80 bg-[#0d0d10] flex flex-wrap items-center gap-3"
      >
        <div className="flex items-center gap-2 text-xs font-mono text-orange-400 shrink-0">
          <span>{activeResource ? 'resources/read' : 'tools/call'}</span>
        </div>

        <label htmlFor="playground-target-select" className="sr-only">
          Select MCP tool or resource
        </label>
        <select
          id="playground-target-select"
          value={selectValue}
          onChange={(e) => {
            const [kind, id] = e.target.value.split(':') as ['tool' | 'resource', string];
            if (kind && id) onSelectEntity({ kind, id });
          }}
          className="flex-1 min-w-[220px] h-9 px-3 text-xs font-mono text-zinc-100 bg-[#141418] border border-zinc-800 rounded-md focus:border-orange-500 focus:outline-none"
        >
          {server.tools.length > 0 && (
            <optgroup label="Tools (tools/call)">
              {server.tools.map((t) => (
                <option key={t.id} value={`tool:${t.id}`}>
                  {t.name}
                </option>
              ))}
            </optgroup>
          )}
          {server.resources.length > 0 && (
            <optgroup label="Resources (resources/read)">
              {server.resources.map((r) => (
                <option key={r.id} value={`resource:${r.id}`}>
                  {r.uri}
                </option>
              ))}
            </optgroup>
          )}
        </select>

        {activeTool && (
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-zinc-300 hover:text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Defaults</span>
          </button>
        )}

        <button
          type="submit"
          disabled={!activeTarget}
          className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-zinc-950 bg-orange-500 hover:bg-orange-400 disabled:opacity-40 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Play className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Send Request</span>
        </button>
      </form>

      {/* Main Split Body */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 min-h-0 divide-y xl:divide-y-0 xl:divide-x divide-zinc-800/80 overflow-y-auto xl:overflow-hidden">
        {/* Left: Auto-Generated Schema Form + History */}
        <div className="xl:col-span-5 flex flex-col min-h-0 xl:overflow-y-auto">
          <div className="p-6 space-y-5 flex-1">
            {activeTool ? (
              <>
                <div>
                  <h1 className="text-sm font-semibold font-mono text-zinc-100">
                    {activeTool.name}
                  </h1>
                  <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                    {activeTool.description || 'No description defined.'}
                  </p>
                </div>

                {activeTool.parameters.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-4 border-t border-zinc-800/80">
                    This tool takes no input parameters. Click Send Request to test the JSON-RPC
                    call.
                  </p>
                ) : (
                  <form id="playground-params-form" onSubmit={handleExecute} className="space-y-4">
                    {activeTool.parameters.map((param) => {
                      const err = fieldErrors[param.name];
                      const val = formValues[param.name];
                      const inputId = `pg-input-${param.id}`;

                      return (
                        <div key={param.id} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor={inputId}
                              className="text-xs font-mono font-medium text-zinc-200"
                            >
                              {param.name}
                              {param.required && (
                                <span className="text-orange-400 ml-1" aria-label="required">
                                  *
                                </span>
                              )}
                            </label>
                            <span className="text-[11px] font-mono text-zinc-500">
                              {param.type}
                              {param.required ? ' · required' : ' · optional'}
                            </span>
                          </div>

                          {param.type === 'boolean' ? (
                            <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                              <input
                                id={inputId}
                                type="checkbox"
                                checked={Boolean(val)}
                                onChange={(e) => {
                                  setFormValues((prev) => ({
                                    ...prev,
                                    [param.name]: e.target.checked,
                                  }));
                                  setFieldErrors((prev) => {
                                    const next = { ...prev };
                                    delete next[param.name];
                                    return next;
                                  });
                                }}
                                className="rounded border-zinc-700 bg-zinc-900 accent-orange-500"
                              />
                              <span>{val ? 'true' : 'false'}</span>
                            </label>
                          ) : param.enumValues && param.enumValues.length > 0 ? (
                            <select
                              id={inputId}
                              value={typeof val === 'string' ? val : ''}
                              onChange={(e) => {
                                setFormValues((prev) => ({
                                  ...prev,
                                  [param.name]: e.target.value,
                                }));
                                setFieldErrors((prev) => {
                                  const next = { ...prev };
                                  delete next[param.name];
                                  return next;
                                });
                              }}
                              className={`w-full h-9 px-3 text-xs font-mono text-zinc-100 bg-[#111115] border rounded-md focus:outline-none ${
                                err
                                  ? 'border-rose-500'
                                  : 'border-zinc-800 focus:border-orange-500'
                              }`}
                            >
                              {!param.required && <option value="">(unset)</option>}
                              {param.enumValues.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : param.type === 'array' || param.type === 'object' ? (
                            <textarea
                              id={inputId}
                              rows={3}
                              value={typeof val === 'string' ? val : ''}
                              onChange={(e) => {
                                setFormValues((prev) => ({
                                  ...prev,
                                  [param.name]: e.target.value,
                                }));
                                setFieldErrors((prev) => {
                                  const next = { ...prev };
                                  delete next[param.name];
                                  return next;
                                });
                              }}
                              placeholder={param.type === 'array' ? '["item"]' : '{"key": "value"}'}
                              className={`w-full p-2.5 text-xs font-mono text-zinc-100 bg-[#111115] border rounded-md focus:outline-none ${
                                err
                                  ? 'border-rose-500'
                                  : 'border-zinc-800 focus:border-orange-500'
                              }`}
                            />
                          ) : (
                            <input
                              id={inputId}
                              type="text"
                              value={typeof val === 'string' ? val : ''}
                              onChange={(e) => {
                                setFormValues((prev) => ({
                                  ...prev,
                                  [param.name]: e.target.value,
                                }));
                                setFieldErrors((prev) => {
                                  const next = { ...prev };
                                  delete next[param.name];
                                  return next;
                                });
                              }}
                              placeholder={param.defaultValue || `Enter ${param.type}...`}
                              className={`w-full h-9 px-3 text-xs font-mono text-zinc-100 bg-[#111115] border rounded-md focus:outline-none ${
                                err
                                  ? 'border-rose-500'
                                  : 'border-zinc-800 focus:border-orange-500'
                              }`}
                            />
                          )}

                          {param.description && (
                            <p className="text-[11px] text-zinc-500">{param.description}</p>
                          )}

                          {err && (
                            <p
                              role="alert"
                              className="flex items-center gap-1.5 text-xs text-rose-400"
                            >
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>{err}</span>
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </form>
                )}
              </>
            ) : activeResource ? (
              <div className="space-y-2">
                <h1 className="text-sm font-semibold text-zinc-100">{activeResource.name}</h1>
                <p className="text-xs font-mono text-orange-300">{activeResource.uri}</p>
                <p className="text-xs text-zinc-400">{activeResource.description}</p>
                <p className="text-xs text-zinc-500 pt-2">
                  Click Send Request to execute <code className="font-mono">resources/read</code>{' '}
                  and inspect the returned content payload.
                </p>
              </div>
            ) : (
              <p className="text-sm text-zinc-500">
                Add at least one tool or resource in the Designer to test calls here.
              </p>
            )}
          </div>

          {/* Call History */}
          {history.length > 0 && (
            <div className="border-t border-zinc-800/80 p-4 bg-[#0b0b0e]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
                  <span>Recent Calls ({history.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setHistory([]);
                    setActiveExecId(null);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-zinc-500 hover:text-zinc-200 transition-colors"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </div>
              <ul className="space-y-1 max-h-40 overflow-y-auto">
                {history.map((item) => {
                  const selectedRow = activeExecution?.id === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setActiveExecId(item.id)}
                        className={`w-full px-2.5 py-1.5 rounded text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                          selectedRow
                            ? 'bg-zinc-800 text-zinc-100'
                            : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                        }`}
                      >
                        <span className="font-mono truncate">{item.targetName}</span>
                        <span className="font-mono text-[11px] tabular-nums text-zinc-500 shrink-0">
                          {item.totalTokens}t · {item.durationMs}ms
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Right: JSON-RPC 2.0 Inspector */}
        <div className="xl:col-span-7 flex flex-col min-h-0 bg-[#0a0a0d] xl:overflow-y-auto">
          {!activeExecution ? (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center">
              <p className="text-sm font-medium text-zinc-300">Ready to execute JSON-RPC call</p>
              <p className="text-xs text-zinc-500 mt-1 max-w-sm">
                Fill in the generated schema inputs on the left and click{' '}
                <strong className="text-zinc-300">Send Request</strong> to inspect the exact MCP
                request, simulated response, and call token cost.
              </p>
            </div>
          ) : (
            <div className="p-6 space-y-5">
              {/* Execution Summary Strip */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-800/80">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums">
                  <span className="text-emerald-400 font-semibold">200 OK</span>
                  <span className="text-zinc-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-zinc-200">{activeExecution.durationMs} ms</span>
                  <span className="text-zinc-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-zinc-300">
                    Req {activeExecution.requestTokens}t + Res {activeExecution.responseTokens}t ={' '}
                    <strong className="text-orange-300">{activeExecution.totalTokens} tok</strong>
                  </span>
                  <span className="text-zinc-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-zinc-400">{formatBytes(activeExecution.payloadBytes)}</span>
                </div>

                {/* View switcher */}
                <div className="flex items-center p-0.5 bg-zinc-900 border border-zinc-800 rounded-md">
                  {(
                    [
                      ['split', 'Split'],
                      ['response', 'Response'],
                      ['request', 'Request'],
                    ] as const
                  ).map(([tab, label]) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setPayloadTab(tab)}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                        payloadTab === tab
                          ? 'bg-zinc-800 text-zinc-100'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {(payloadTab === 'split' || payloadTab === 'request') && (
                <SyntaxCodeBlock
                  code={JSON.stringify(activeExecution.request, null, 2)}
                  language="json"
                  title="JSON-RPC 2.0 Request"
                  subtitle={`~${activeExecution.requestTokens} tokens`}
                  copied={copiedKey === 'req'}
                  onCopy={() =>
                    triggerCopy(
                      'req',
                      JSON.stringify(activeExecution.request, null, 2),
                      'JSON-RPC request copied'
                    )
                  }
                  maxHeightClass={payloadTab === 'split' ? 'max-h-[240px]' : 'max-h-[520px]'}
                />
              )}

              {(payloadTab === 'split' || payloadTab === 'response') && (
                <SyntaxCodeBlock
                  code={JSON.stringify(activeExecution.response, null, 2)}
                  language="json"
                  title="JSON-RPC 2.0 Response"
                  subtitle={`~${activeExecution.responseTokens} tokens`}
                  copied={copiedKey === 'res'}
                  onCopy={() =>
                    triggerCopy(
                      'res',
                      JSON.stringify(activeExecution.response, null, 2),
                      'JSON-RPC response copied'
                    )
                  }
                  onDownload={() =>
                    onDownloadFile(
                      `${activeExecution.targetName.replace(/[^a-zA-Z0-9_-]/g, '_')}-response.json`,
                      JSON.stringify(activeExecution.response, null, 2),
                      'application/json'
                    )
                  }
                  downloadLabel="Save JSON"
                  maxHeightClass={payloadTab === 'split' ? 'max-h-[340px]' : 'max-h-[520px]'}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
