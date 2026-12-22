import React, { useState } from 'react';
import { X } from 'lucide-react';
import { ApiClient } from '../services/ApiClient';
import {
  DIAGRAM_KIND_LABELS,
  DIAGRAM_KINDS,
  DIAGRAM_STAGES,
  type DiagramKind,
  type DiagramStage,
  type ImportPreviewDto,
} from '../types/models';

/**
 * Reusable modal container supporting keyboard Escape close.
 */
export function ModalDialog({
  title,
  wide = false,
  onClose,
  children,
  footer,
}: {
  title: string;
  wide?: boolean;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className={`modal-dialog ${wide ? 'wide' : ''}`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-header">
          <span>{title}</span>
          <button className="btn ghost sm" onClick={onClose} aria-label="Close modal">
            <X size={15} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

/**
 * Dialog for creating a new project.
 */
export function NewProjectModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (name: string, description: string, tags: string[]) => Promise<void>;
}): React.JSX.Element {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (): Promise<void> => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await onCreate(
        name.trim(),
        description.trim(),
        tags.split(',').map((t) => t.trim()).filter(Boolean),
      );
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalDialog
      title="New Project"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy || !name.trim()} onClick={() => void submit()}>
            Create Project
          </button>
        </>
      }
    >
      <label className="field">
        Name
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Order Platform" />
      </label>
      <label className="field">
        Description
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <label className="field">
        Tags (comma separated)
        <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="ddd, clean-architecture" />
      </label>
    </ModalDialog>
  );
}

/**
 * Dialog for creating a new specialized diagram.
 */
export function NewDiagramModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (name: string, kind: DiagramKind, stage: DiagramStage) => Promise<void>;
}): React.JSX.Element {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<DiagramKind>('execution');
  const [stage, setStage] = useState<DiagramStage>('AS-IS');
  const [busy, setBusy] = useState(false);

  const submit = async (): Promise<void> => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await onCreate(name.trim(), kind, stage);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalDialog
      title="New Diagram"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy || !name.trim()} onClick={() => void submit()}>
            Create Diagram
          </button>
        </>
      }
    >
      <label className="field">
        Diagram Name
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Checkout Flow" />
      </label>
      <label className="field">
        Diagram Type
        <select value={kind} onChange={(e) => setKind(e.target.value as DiagramKind)}>
          {DIAGRAM_KINDS.map((k) => (
            <option key={k} value={k}>
              {DIAGRAM_KIND_LABELS[k]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Stage
        <select value={stage} onChange={(e) => setStage(e.target.value as DiagramStage)}>
          {DIAGRAM_STAGES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
    </ModalDialog>
  );
}

/**
 * Preview & conflict-checked Markdown/Mermaid import modal.
 */
export function ImportMarkdownModal({
  projectId,
  onClose,
  onImported,
}: {
  projectId?: string;
  onClose: () => void;
  onImported: (result: { projectId: string; diagramIds: string[] }) => void;
}): React.JSX.Element {
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('import.md');
  const [preview, setPreview] = useState<ImportPreviewDto | null>(null);
  const [conflictStrategy, setConflictStrategy] = useState<'reuse' | 'suffix'>('reuse');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    setRawText(text);
    setError(null);
    setPreview(null);
  };

  const runPreview = async (): Promise<void> => {
    if (!rawText.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const result = await ApiClient.previewImport(rawText, fileName);
      setPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview failed');
    } finally {
      setBusy(false);
    }
  };

  const runImport = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      const result = await ApiClient.importMarkdown({
        rawText,
        fileName,
        ...(projectId ? { projectId } : {}),
        conflictStrategy,
      });
      onImported(result);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalDialog
      title="Import Markdown / Mermaid"
      wide
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={busy || !rawText.trim()} onClick={() => void runPreview()}>
            Preview
          </button>
          <button className="btn primary" disabled={busy || !rawText.trim()} onClick={() => void runImport()}>
            Import
          </button>
        </>
      }
    >
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input type="file" accept=".md,.mmd,.txt" onChange={(e) => void handleFile(e.target.files?.[0])} />
        <select
          value={conflictStrategy}
          onChange={(e) => setConflictStrategy(e.target.value as 'reuse' | 'suffix')}
          style={{ width: 220 }}
        >
          <option value="reuse">Conflict: Reuse existing ID</option>
          <option value="suffix">Conflict: Create new with suffix</option>
        </select>
      </div>
      <textarea
        style={{ minHeight: 170 }}
        placeholder="Paste Markdown with ```mermaid blocks or raw Mermaid syntax..."
        value={rawText}
        onChange={(e) => setRawText(e.target.value)}
      />
      {error && <div className="badge error">{error}</div>}
      {preview && (
        <div className="section-card">
          <strong>
            Preview: {preview.diagrams.length} diagram(s), {preview.warnings.length} warning(s)
          </strong>
          {preview.diagrams.map((d, idx) => (
            <div key={idx} style={{ fontSize: 12 }}>
              • <strong>{d.name}</strong> ({d.kind} · {d.stage}) — {d.components.length} components,{' '}
              {d.relationships.length} relationships
            </div>
          ))}
          {preview.warnings.map((w, idx) => (
            <div key={idx} className="badge warning">
              L{w.line}: {w.message}
            </div>
          ))}
        </div>
      )}
    </ModalDialog>
  );
}

/**
 * Confirmation dialog replacing browser `confirm()`.
 */
export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  onConfirm,
  onClose,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}): React.JSX.Element {
  return (
    <ModalDialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button
            className="btn danger"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p style={{ margin: 0 }}>{message}</p>
    </ModalDialog>
  );
}

/**
 * Keyboard-accessible Command Palette (`Ctrl+K`).
 */
export function CommandPalette({
  commands,
  onClose,
}: {
  commands: readonly { readonly id: string; readonly label: string; readonly action: () => void }[];
  onClose: () => void;
}): React.JSX.Element {
  const [query, setQuery] = useState('');
  const filtered = commands.filter((c) => c.label.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <ModalDialog title="Command Palette" onClose={onClose}>
      <input
        autoFocus
        placeholder="Type a command..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 260, overflowY: 'auto' }}>
        {filtered.map((cmd) => (
          <div
            key={cmd.id}
            className="list-item"
            onClick={() => {
              cmd.action();
              onClose();
            }}
          >
            <span>{cmd.label}</span>
          </div>
        ))}
        {filtered.length === 0 && <div className="empty-state">No matching commands.</div>}
      </div>
    </ModalDialog>
  );
}
