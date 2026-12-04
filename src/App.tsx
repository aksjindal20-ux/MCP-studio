import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { McpResource, McpServerConfig, McpTool, WorkspaceTab } from './types/mcp';
import { cloneTemplate, SERVER_TEMPLATES } from './data/templates';
import {
  auditServerTokens,
  compactVerboseDescriptions,
  parseImportedServerJson,
} from './utils/mcpEngine';
import { TopBar } from './components/TopBar';
import { DiagnosticsBar } from './components/DiagnosticsBar';
import { SidebarExplorer, type SelectedEntity } from './components/SidebarExplorer';
import { DesignerView } from './components/DesignerView';
import { PlaygroundView } from './components/PlaygroundView';
import { TokenAuditorView } from './components/TokenAuditorView';
import { ExportConfigView } from './components/ExportConfigView';
import { ImportModal } from './components/ImportModal';
import { ReadmeModal } from './components/ReadmeModal';
import { Footer } from './components/Footer';
import { Toast, type ToastMessage } from './components/Toast';

const STORAGE_KEY = 'mcp_studio_server_v1';

function loadInitialServer(): { server: McpServerConfig; templateId: string } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as McpServerConfig;
      if (parsed && typeof parsed.name === 'string' && Array.isArray(parsed.tools)) {
        const matched = SERVER_TEMPLATES.find((t) => t.id === parsed.id);
        return { server: parsed, templateId: matched ? matched.id : 'custom' };
      }
    }
  } catch {
    // Fallback to default template
  }
  return { server: cloneTemplate('postgres-reader'), templateId: 'postgres-reader' };
}

export default function App() {
  const initial = useMemo(() => loadInitialServer(), []);
  const [server, setServer] = useState<McpServerConfig>(initial.server);
  const [activeTemplateId, setActiveTemplateId] = useState<string>(initial.templateId);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('designer');
  const [selected, setSelected] = useState<SelectedEntity | null>(() => {
    if (initial.server.tools[0]) return { kind: 'tool', id: initial.server.tools[0].id };
    if (initial.server.resources[0]) return { kind: 'resource', id: initial.server.resources[0].id };
    return null;
  });
  const [importOpen, setImportOpen] = useState(false);
  const [readmeOpen, setReadmeOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const sampleCycleRef = useRef(0);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(server));
    } catch {
      // Ignore storage quota errors in restricted sandboxes
    }
  }, [server]);

  const showToast = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), text, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const audit = useMemo(() => auditServerTokens(server), [server]);

  const handleCopyText = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(`Copied! ${label}`);
      } catch {
        // Fallback copy path when clipboard permission is restricted
        const el = document.createElement('textarea');
        el.value = text;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
        showToast(`Copied! ${label}`);
      }
    },
    [showToast]
  );

  const handleDownloadFile = useCallback(
    (filename: string, content: string, mime: string) => {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${filename}`);
    },
    [showToast]
  );

  const handleSelectTemplate = useCallback(
    (templateId: string) => {
      if (templateId === 'custom') return;
      const next = cloneTemplate(templateId);
      setServer(next);
      setActiveTemplateId(templateId);
      setSelected(next.tools[0] ? { kind: 'tool', id: next.tools[0].id } : null);
      const tpl = SERVER_TEMPLATES.find((t) => t.id === templateId);
      showToast(`Loaded "${tpl?.label ?? templateId}" template`);
    },
    [showToast]
  );

  const handleLoadSampleData = useCallback(() => {
    const currentIdx = SERVER_TEMPLATES.findIndex((t) => t.id === activeTemplateId);
    const nextIdx =
      currentIdx >= 0
        ? (currentIdx + 1) % SERVER_TEMPLATES.length
        : sampleCycleRef.current % SERVER_TEMPLATES.length;
    sampleCycleRef.current = nextIdx + 1;
    const tpl = SERVER_TEMPLATES[nextIdx];
    const cloned = cloneTemplate(tpl.id);
    setServer(cloned);
    setActiveTemplateId(tpl.id);
    setSelected(cloned.tools[0] ? { kind: 'tool', id: cloned.tools[0].id } : null);
    showToast(`Loaded sample: ${tpl.label}`);
  }, [activeTemplateId, showToast]);

  const handleAddTool = useCallback(() => {
    const newTool: McpTool = {
      id: `tool-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `custom_tool_${server.tools.length + 1}`,
      description: 'Describe what this tool reads or executes.',
      parameters: [
        {
          id: `param-${Date.now()}`,
          name: 'query',
          type: 'string',
          description: 'Primary input argument.',
          required: true,
          defaultValue: 'example',
        },
      ],
      mockResponse: JSON.stringify({ query: '{{query}}', status: 'ok' }, null, 2),
    };
    setServer((prev) => ({ ...prev, tools: [...prev.tools, newTool] }));
    setSelected({ kind: 'tool', id: newTool.id });
    setActiveTab('designer');
  }, [server.tools.length]);

  const handleDeleteTool = useCallback((id: string) => {
    setServer((prev) => {
      const remaining = prev.tools.filter((t) => t.id !== id);
      setSelected((curr) => {
        if (curr?.kind === 'tool' && curr.id === id) {
          if (remaining[0]) return { kind: 'tool', id: remaining[0].id };
          if (prev.resources[0]) return { kind: 'resource', id: prev.resources[0].id };
          return null;
        }
        return curr;
      });
      return { ...prev, tools: remaining };
    });
  }, []);

  const handleUpdateTool = useCallback((toolId: string, updated: McpTool) => {
    setServer((prev) => ({
      ...prev,
      tools: prev.tools.map((t) => (t.id === toolId ? updated : t)),
    }));
  }, []);

  const handleAddResource = useCallback(() => {
    const newRes: McpResource = {
      id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      uri: `resource://${server.name || 'server'}/item-${server.resources.length + 1}`,
      name: `Resource ${server.resources.length + 1}`,
      description: 'Static or dynamic context document exposed via MCP resources/read.',
      mimeType: 'application/json',
      mockContent: JSON.stringify({ ready: true }, null, 2),
    };
    setServer((prev) => ({ ...prev, resources: [...prev.resources, newRes] }));
    setSelected({ kind: 'resource', id: newRes.id });
    setActiveTab('designer');
  }, [server.name, server.resources.length]);

  const handleDeleteResource = useCallback((id: string) => {
    setServer((prev) => {
      const remaining = prev.resources.filter((r) => r.id !== id);
      setSelected((curr) => {
        if (curr?.kind === 'resource' && curr.id === id) {
          if (prev.tools[0]) return { kind: 'tool', id: prev.tools[0].id };
          if (remaining[0]) return { kind: 'resource', id: remaining[0].id };
          return null;
        }
        return curr;
      });
      return { ...prev, resources: remaining };
    });
  }, []);

  const handleUpdateResource = useCallback((resourceId: string, updated: McpResource) => {
    setServer((prev) => ({
      ...prev,
      resources: prev.resources.map((r) => (r.id === resourceId ? updated : r)),
    }));
  }, []);

  const handleImportRaw = useCallback(
    (raw: string): { ok: boolean; error?: string } => {
      const result = parseImportedServerJson(raw);
      if (!result.ok) {
        return { ok: false, error: result.error };
      }
      setServer(result.server);
      setActiveTemplateId('custom');
      setSelected(
        result.server.tools[0]
          ? { kind: 'tool', id: result.server.tools[0].id }
          : result.server.resources[0]
            ? { kind: 'resource', id: result.server.resources[0].id }
            : null
      );
      showToast(result.summary);
      return { ok: true };
    },
    [showToast]
  );

  const handleDropJsonFile = useCallback(
    (text: string, filename: string) => {
      const res = handleImportRaw(text);
      if (!res.ok) {
        showToast(`${filename}: ${res.error}`, 'error');
      }
    },
    [handleImportRaw, showToast]
  );

  const handleCompactVerbose = useCallback(() => {
    setServer((prev) => compactVerboseDescriptions(prev));
    showToast('Compacted verbose descriptions to save system tokens');
  }, [showToast]);

  return (
    <div className="min-h-screen h-screen flex flex-col bg-[#09090b] text-zinc-100 overflow-hidden">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLoadSample={handleLoadSampleData}
        onOpenReadme={() => setReadmeOpen(true)}
        onToggleMobileMenu={() => setMobileSidebarOpen((v) => !v)}
        auditIssueCount={audit.issues.length}
      />

      <DiagnosticsBar
        server={server}
        audit={audit}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <SidebarExplorer
          server={server}
          audit={audit}
          selected={selected}
          activeTemplateId={activeTemplateId}
          onSelectEntity={(entity) => {
            setSelected(entity);
            if (activeTab === 'auditor' || activeTab === 'export') {
              setActiveTab('designer');
            }
          }}
          onAddTool={handleAddTool}
          onDeleteTool={handleDeleteTool}
          onAddResource={handleAddResource}
          onDeleteResource={handleDeleteResource}
          onSelectTemplate={handleSelectTemplate}
          onUpdateServerMeta={(patch) => setServer((prev) => ({ ...prev, ...patch }))}
          onOpenImportModal={() => setImportOpen(true)}
          onDropJsonFile={handleDropJsonFile}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <main className="flex-1 min-w-0 h-full overflow-hidden bg-[#09090b]">
          {activeTab === 'designer' && (
            <DesignerView
              server={server}
              selected={selected}
              onUpdateTool={handleUpdateTool}
              onUpdateResource={handleUpdateResource}
              onReplaceServerFromRawJson={handleImportRaw}
              onAddTool={handleAddTool}
              onTestInPlayground={(entity) => {
                setSelected(entity);
                setActiveTab('playground');
              }}
              onCopyText={handleCopyText}
            />
          )}

          {activeTab === 'playground' && (
            <PlaygroundView
              server={server}
              selected={selected}
              onSelectEntity={setSelected}
              onCopyText={handleCopyText}
              onDownloadFile={handleDownloadFile}
            />
          )}

          {activeTab === 'auditor' && (
            <TokenAuditorView
              audit={audit}
              onCompactVerbose={handleCompactVerbose}
              onJumpToEntity={(entity) => {
                setSelected(entity);
                setActiveTab('designer');
              }}
            />
          )}

          {activeTab === 'export' && (
            <ExportConfigView
              server={server}
              onUpdateServer={(patch) => setServer((prev) => ({ ...prev, ...patch }))}
              onCopyText={handleCopyText}
              onDownloadFile={handleDownloadFile}
            />
          )}
        </main>
      </div>

      <Footer />

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImportRaw={handleImportRaw}
      />

      <ReadmeModal
        open={readmeOpen}
        server={server}
        onClose={() => setReadmeOpen(false)}
        onCopyText={handleCopyText}
        onDownloadFile={handleDownloadFile}
      />

      <Toast toast={toast} />
    </div>
  );
}
