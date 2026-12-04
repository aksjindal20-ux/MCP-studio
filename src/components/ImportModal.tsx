import React, { useRef, useState } from 'react';
import { AlertCircle, FileJson, Upload, X } from 'lucide-react';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  onImportRaw: (raw: string) => { ok: boolean; error?: string };
}

export const ImportModal: React.FC<ImportModalProps> = ({ open, onClose, onImportRaw }) => {
  const [rawText, setRawText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleFile = async (file: File) => {
    try {
      const text = await file.text();
      setRawText(text);
      setError(null);
    } catch {
      setError('Could not read the selected file.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onImportRaw(rawText);
    if (!res.ok) {
      setError(res.error || 'Unable to parse JSON input.');
    } else {
      setRawText('');
      setError(null);
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
    >
      <div className="w-full max-w-2xl rounded-lg border border-zinc-800 bg-[#111115] overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <FileJson className="w-4 h-4 text-orange-400" aria-hidden="true" />
            <h2 id="import-modal-title" className="text-sm font-semibold text-zinc-100">
              Import MCP JSON or Client Config
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="p-1 text-zinc-400 hover:text-zinc-100 rounded hover:bg-zinc-800 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Drag and Drop Area */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFile(file);
            }}
            className={`p-5 rounded-lg border border-dashed text-center transition-colors ${
              dragging
                ? 'border-orange-500 bg-orange-950/20'
                : 'border-zinc-700 bg-[#0b0b0e] hover:border-zinc-600'
            }`}
          >
            <Upload className="w-5 h-5 text-zinc-400 mx-auto mb-2" aria-hidden="true" />
            <p className="text-xs text-zinc-300">
              Drag and drop a <code className="font-mono text-zinc-100">.json</code> file here, or
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-2 px-3 py-1.5 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-md transition-colors"
            >
              Browse local files
            </button>
            <p className="mt-2 text-[11px] text-zinc-500">
              Supports MCP Studio manifests, raw <code className="font-mono">tools/list</code>{' '}
              arrays, and <code className="font-mono">claude_desktop_config.json</code>.
            </p>
          </div>

          <div>
            <label htmlFor="import-json-textarea" className="block text-xs font-medium text-zinc-300 mb-1.5">
              Or paste raw JSON
            </label>
            <textarea
              id="import-json-textarea"
              rows={8}
              spellCheck={false}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setError(null);
              }}
              placeholder='{ "mcpServers": { "my-server": { "command": "npx", "args": ["-y", "..."] } } }'
              className="w-full p-3 font-mono text-xs leading-6 text-zinc-100 bg-[#09090b] border border-zinc-800 rounded-md focus:border-orange-500 focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 px-3 py-2.5 rounded-md border border-rose-500/40 bg-rose-950/30 text-xs text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-zinc-950 bg-orange-500 hover:bg-orange-400 rounded-md transition-colors"
            >
              Import Server
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
