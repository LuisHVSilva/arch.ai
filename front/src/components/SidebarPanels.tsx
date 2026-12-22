import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Download,
  FileText,
  FolderPlus,
  GitBranch,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ApiClient } from '../services/ApiClient';
import { VisualExportService } from '../services/VisualExportService';
import type { LeftTab } from '../stores/useStudioStore';
import {
  DIAGRAM_KIND_LABELS,
  type AdrDto,
  type ArchitectureComponentDto,
  type DatabaseTableDto,
  type DiagramDto,
  type DiagramVersionDto,
  type DocumentationPageDto,
  type FolderDto,
  type GlossaryTermDto,
  type GovernanceReportDto,
  type GovernanceRuleDto,
  type SnapshotDiffDto,
} from '../types/models';

export interface SidebarPanelsProps {
  readonly tab: LeftTab;
  readonly projectId: string;
  readonly folders: readonly FolderDto[];
  readonly diagrams: readonly DiagramDto[];
  readonly activeDiagramId: string | null;
  readonly onOpenDiagram: (diagramId: string) => void;
  readonly onNewDiagram: () => void;
  readonly onRefreshProject: () => void;
  readonly onAddComponentToCanvas: (comp: ArchitectureComponentDto) => void;
  readonly onHighlightComponents: (ids: string[]) => void;
  readonly onNotify: (msg: string, kind?: 'info' | 'success' | 'warning' | 'error') => void;
}

/**
 * Contextual left sidebar rendering Explorer, Shared Components, ERD Tables/DDL, Docs (with Markdown preview),
 * ADRs, Ubiquitous Language Glossary, Versioning/Diff, and Governance Rules.
 */
export function SidebarPanels({
  tab,
  projectId,
  folders,
  diagrams,
  activeDiagramId,
  onOpenDiagram,
  onNewDiagram,
  onRefreshProject,
  onAddComponentToCanvas,
  onHighlightComponents,
  onNotify,
}: SidebarPanelsProps): React.JSX.Element {
  const [search, setSearch] = useState('');
  const [folderName, setFolderName] = useState('');
  const [components, setComponents] = useState<ArchitectureComponentDto[]>([]);
  const [tables, setTables] = useState<DatabaseTableDto[]>([]);
  const [newTableName, setNewTableName] = useState('');
  const [docs, setDocs] = useState<DocumentationPageDto[]>([]);
  const [activeDoc, setActiveDoc] = useState<DocumentationPageDto | null>(null);
  const [docPreviewHtml, setDocPreviewHtml] = useState('');
  const [newDocTitle, setNewDocTitle] = useState('');
  const [adrs, setAdrs] = useState<AdrDto[]>([]);
  const [newAdrTitle, setNewAdrTitle] = useState('');
  const [glossary, setGlossary] = useState<GlossaryTermDto[]>([]);
  const [newTerm, setNewTerm] = useState('');
  const [newDef, setNewDef] = useState('');
  const [versions, setVersions] = useState<DiagramVersionDto[]>([]);
  const [snapName, setSnapName] = useState('');
  const [diffResult, setDiffResult] = useState<SnapshotDiffDto | null>(null);
  const [rules, setRules] = useState<GovernanceRuleDto[]>([]);
  const [report, setReport] = useState<GovernanceReportDto | null>(null);

  const activeDocId = activeDoc?.id ?? null;
  const activeDocBody = activeDoc?.bodyMarkdown ?? '';

  useEffect(() => {
    if (tab === 'components') {
      void ApiClient.listComponents(projectId).then(setComponents).catch((e: Error) => onNotify(e.message, 'error'));
    } else if (tab === 'database') {
      void ApiClient.listTables(projectId).then(setTables).catch((e: Error) => onNotify(e.message, 'error'));
    } else if (tab === 'docs') {
      void ApiClient.listDocs(projectId).then(setDocs).catch((e: Error) => onNotify(e.message, 'error'));
    } else if (tab === 'adrs') {
      void ApiClient.listAdrs(projectId).then(setAdrs).catch((e: Error) => onNotify(e.message, 'error'));
    } else if (tab === 'glossary') {
      void ApiClient.listGlossary(projectId).then(setGlossary).catch((e: Error) => onNotify(e.message, 'error'));
    } else if (tab === 'versions') {
      void ApiClient.listVersions(projectId, activeDiagramId ?? undefined)
        .then(setVersions)
        .catch((e: Error) => onNotify(e.message, 'error'));
    } else if (tab === 'governance') {
      void ApiClient.listRules(projectId).then(setRules).catch((e: Error) => onNotify(e.message, 'error'));
    }
  }, [tab, projectId, activeDiagramId, onNotify]);

  useEffect(() => {
    if (!activeDocId) {
      setDocPreviewHtml('');
      return;
    }
    void VisualExportService.renderMarkdownSafe(activeDocBody).then(setDocPreviewHtml);
  }, [activeDocId, activeDocBody]);

  if (tab === 'explorer') {
    const filtered = diagrams.filter((d) => d.name.toLowerCase().includes(search.toLowerCase()));
    return (
      <div className="side-panel">
        <div className="panel-header">
          <span>Explorer</span>
          <button className="btn ghost sm" onClick={onNewDiagram} title="New diagram">
            <Plus size={14} />
          </button>
        </div>
        <div className="panel-content">
          <input
            placeholder="Search diagrams..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 4 }}>
            <input
              placeholder="New folder"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
            />
            <button
              className="btn sm"
              title="Create folder"
              onClick={() => {
                if (!folderName.trim()) return;
                void ApiClient.createFolder(projectId, folderName.trim()).then(() => {
                  setFolderName('');
                  onRefreshProject();
                  onNotify('Folder created', 'success');
                });
              }}
            >
              <FolderPlus size={13} />
            </button>
          </div>

          {folders.map((folder) => {
            const items = filtered.filter((d) => d.folderId === folder.id);
            return (
              <div key={folder.id} className="section-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 11 }}>{folder.name}</strong>
                  <button
                    className="btn ghost sm"
                    onClick={() =>
                      void ApiClient.deleteFolder(folder.id).then(() => onRefreshProject())
                    }
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
                {items.map((d) => (
                  <div
                    key={d.id}
                    className={`list-item ${d.id === activeDiagramId ? 'active' : ''}`}
                    onClick={() => onOpenDiagram(d.id)}
                  >
                    <span className="item-main">{d.name}</span>
                    <span className="badge">{d.stage}</span>
                  </div>
                ))}
              </div>
            );
          })}

          <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', marginTop: 4 }}>
            Diagrams ({filtered.filter((d) => !d.folderId).length})
          </div>
          {filtered
            .filter((d) => !d.folderId)
            .map((d) => (
              <div
                key={d.id}
                className={`list-item ${d.id === activeDiagramId ? 'active' : ''}`}
                onClick={() => onOpenDiagram(d.id)}
              >
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <span className="item-main">{d.name}</span>
                  <small style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                    {DIAGRAM_KIND_LABELS[d.kind]}
                  </small>
                </div>
                <span className="badge">{d.stage}</span>
              </div>
            ))}
        </div>
      </div>
    );
  }

  if (tab === 'components') {
    const filtered = components.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()));
    return (
      <div className="side-panel">
        <div className="panel-header">
          <span>Shared Components</span>
          <button
            className="btn ghost sm"
            onClick={() => void ApiClient.listComponents(projectId).then(setComponents)}
          >
            <RefreshCw size={13} />
          </button>
        </div>
        <div className="panel-content">
          <input
            placeholder="Filter components..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {filtered.map((c) => (
            <div key={c.id} className="section-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{c.name}</strong>
                <button
                  className="btn sm"
                  title="Place on active diagram"
                  onClick={() => onAddComponentToCanvas(c)}
                >
                  <Plus size={12} />
                </button>
              </div>
              <small style={{ color: 'var(--text-muted)' }}>
                {c.componentType} {c.layer ? `· ${c.layer}` : ''}
              </small>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'database') {
    return (
      <div className="side-panel">
        <div className="panel-header">
          <span>Database / ERD</span>
          <Database size={14} />
        </div>
        <div className="panel-content">
          <div style={{ display: 'flex', gap: 4 }}>
            <input
              placeholder="table_name"
              value={newTableName}
              onChange={(e) => setNewTableName(e.target.value)}
            />
            <button
              className="btn sm primary"
              onClick={() => {
                if (!newTableName.trim()) return;
                void ApiClient.createTable(projectId, {
                  tableName: newTableName.trim(),
                  columns: [
                    {
                      id: crypto.randomUUID(),
                      columnName: 'id',
                      dataType: 'UUID',
                      isPrimaryKey: true,
                      isNullable: false,
                      isUnique: true,
                      defaultValue: null,
                      referencesTable: null,
                      referencesColumn: null,
                      description: 'Primary key',
                      sortOrder: 0,
                    },
                  ],
                }).then(async () => {
                  setNewTableName('');
                  setTables(await ApiClient.listTables(projectId));
                  onNotify('Table created', 'success');
                });
              }}
            >
              <Plus size={12} />
            </button>
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              className="btn sm"
              style={{ flex: 1 }}
              onClick={() =>
                void ApiClient.exportDdl(projectId, 'sqlite').then((sql) =>
                  VisualExportService.download('schema-sqlite.sql', sql),
                )
              }
            >
              <Download size={12} /> SQLite DDL
            </button>
            <button
              className="btn sm"
              style={{ flex: 1 }}
              onClick={() =>
                void ApiClient.exportDdl(projectId, 'postgresql').then((sql) =>
                  VisualExportService.download('schema-postgresql.sql', sql),
                )
              }
            >
              <Download size={12} /> PG DDL
            </button>
          </div>
          {tables.map((t) => (
            <div key={t.id} className="section-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{t.tableName}</strong>
                <button
                  className="btn ghost sm"
                  onClick={() =>
                    void ApiClient.deleteTable(t.id).then(async () =>
                      setTables(await ApiClient.listTables(projectId)),
                    )
                  }
                >
                  <Trash2 size={11} />
                </button>
              </div>
              {t.columns.map((c) => (
                <code key={c.id} style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
                  {c.isPrimaryKey ? 'PK ' : ''}
                  {c.columnName}: {c.dataType}
                  {c.referencesTable ? ` → ${c.referencesTable}` : ''}
                </code>
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'docs') {
    return (
      <div className="side-panel">
        <div className="panel-header">
          <span>Documentation</span>
          <FileText size={14} />
        </div>
        <div className="panel-content">
          <div style={{ display: 'flex', gap: 4 }}>
            <input
              placeholder="New page title"
              value={newDocTitle}
              onChange={(e) => setNewDocTitle(e.target.value)}
            />
            <button
              className="btn sm primary"
              onClick={() => {
                if (!newDocTitle.trim()) return;
                void ApiClient.createDoc(projectId, {
                  title: newDocTitle.trim(),
                  bodyMarkdown: `# ${newDocTitle.trim()}\n\n`,
                }).then(async (created) => {
                  setNewDocTitle('');
                  setDocs(await ApiClient.listDocs(projectId));
                  setActiveDoc(created);
                });
              }}
            >
              <Plus size={12} />
            </button>
          </div>
          {docs.map((doc) => (
            <div
              key={doc.id}
              className={`list-item ${activeDoc?.id === doc.id ? 'active' : ''}`}
              onClick={() => setActiveDoc(doc)}
            >
              <span className="item-main">{doc.title}</span>
              <button
                className="btn ghost sm"
                onClick={(e) => {
                  e.stopPropagation();
                  void ApiClient.deleteDoc(doc.id).then(async () => {
                    setDocs(await ApiClient.listDocs(projectId));
                    if (activeDoc?.id === doc.id) setActiveDoc(null);
                  });
                }}
              >
                <Trash2 size={11} />
              </button>
            </div>
          ))}
          {activeDoc && (
            <div className="section-card">
              <textarea
                value={activeDoc.bodyMarkdown}
                style={{ minHeight: 110 }}
                onChange={(e) => {
                  const body = e.target.value;
                  setActiveDoc({ ...activeDoc, bodyMarkdown: body });
                }}
              />
              <button
                className="btn sm primary"
                onClick={() =>
                  void ApiClient.updateDoc(activeDoc.id, {
                    bodyMarkdown: activeDoc.bodyMarkdown,
                  }).then(() => onNotify('Document saved', 'success'))
                }
              >
                Save Document
              </button>
              <div
                className="markdown-preview"
                dangerouslySetInnerHTML={{ __html: docPreviewHtml }}
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  if (tab === 'adrs') {
    return (
      <div className="side-panel">
        <div className="panel-header">
          <span>ADRs</span>
          <GitBranch size={14} />
        </div>
        <div className="panel-content">
          <div style={{ display: 'flex', gap: 4 }}>
            <input
              placeholder="Decision title"
              value={newAdrTitle}
              onChange={(e) => setNewAdrTitle(e.target.value)}
            />
            <button
              className="btn sm primary"
              onClick={() => {
                if (!newAdrTitle.trim()) return;
                void ApiClient.createAdr(projectId, {
                  title: newAdrTitle.trim(),
                  status: 'Proposed',
                }).then(async () => {
                  setNewAdrTitle('');
                  setAdrs(await ApiClient.listAdrs(projectId));
                  onNotify('ADR created', 'success');
                });
              }}
            >
              <Plus size={12} />
            </button>
          </div>
          {adrs.map((adr) => (
            <div key={adr.id} className="section-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="badge info">{adr.adrKey}</span>
                <span className="badge">{adr.status}</span>
              </div>
              <strong style={{ fontSize: 12 }}>{adr.title}</strong>
              <small style={{ color: 'var(--text-muted)' }}>{adr.decisionDate}</small>
              <button
                className="btn ghost sm danger"
                onClick={() =>
                  void ApiClient.deleteAdr(adr.id).then(async () =>
                    setAdrs(await ApiClient.listAdrs(projectId)),
                  )
                }
              >
                <Trash2 size={11} /> Remove
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'glossary') {
    return (
      <div className="side-panel">
        <div className="panel-header">
          <span>Ubiquitous Language</span>
        </div>
        <div className="panel-content">
          <input placeholder="Term" value={newTerm} onChange={(e) => setNewTerm(e.target.value)} />
          <textarea placeholder="Definition" value={newDef} onChange={(e) => setNewDef(e.target.value)} />
          <button
            className="btn sm primary"
            onClick={() => {
              if (!newTerm.trim()) return;
              void ApiClient.createGlossaryTerm(projectId, {
                term: newTerm.trim(),
                definition: newDef.trim(),
              }).then(async () => {
                setNewTerm('');
                setNewDef('');
                setGlossary(await ApiClient.listGlossary(projectId));
                onNotify('Term added', 'success');
              });
            }}
          >
            <Plus size={12} /> Add Term
          </button>
          {glossary.map((g) => (
            <div key={g.id} className="section-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{g.term}</strong>
                <button
                  className="btn ghost sm"
                  onClick={() =>
                    void ApiClient.deleteGlossaryTerm(g.id).then(async () =>
                      setGlossary(await ApiClient.listGlossary(projectId)),
                    )
                  }
                >
                  <Trash2 size={11} />
                </button>
              </div>
              <small style={{ color: 'var(--text-secondary)' }}>{g.definition}</small>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'versions') {
    return (
      <div className="side-panel">
        <div className="panel-header">
          <span>Snapshots & Diff</span>
          <History size={14} />
        </div>
        <div className="panel-content">
          {activeDiagramId ? (
            <div style={{ display: 'flex', gap: 4 }}>
              <input
                placeholder="Snapshot name (e.g. v1.0)"
                value={snapName}
                onChange={(e) => setSnapName(e.target.value)}
              />
              <button
                className="btn sm primary"
                onClick={() => {
                  void ApiClient.createSnapshot(activeDiagramId, {
                    versionName: snapName.trim() || `v${versions.length + 1}`,
                    message: 'Manual snapshot',
                  }).then(async () => {
                    setSnapName('');
                    setVersions(await ApiClient.listVersions(projectId, activeDiagramId));
                    onNotify('Snapshot saved', 'success');
                  });
                }}
              >
                Save
              </button>
            </div>
          ) : (
            <small style={{ color: 'var(--text-muted)' }}>Open a diagram to create snapshots.</small>
          )}
          {versions.map((v) => (
            <div key={v.id} className="section-card">
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong>{v.versionName}</strong>
                <span className="badge">{v.stage}</span>
              </div>
              <small style={{ color: 'var(--text-muted)' }}>{v.createdAt.slice(0, 10)}</small>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  className="btn sm"
                  onClick={() =>
                    void ApiClient.compareVersion(v.id)
                      .then(setDiffResult)
                      .catch((e: Error) => onNotify(e.message, 'error'))
                  }
                >
                  Compare
                </button>
                <button
                  className="btn sm"
                  onClick={() =>
                    void ApiClient.restoreVersion(v.id)
                      .then(async () => {
                        if (activeDiagramId) onOpenDiagram(activeDiagramId);
                        setVersions(await ApiClient.listVersions(projectId, activeDiagramId ?? undefined));
                        onNotify('Snapshot restored (backup saved)', 'success');
                      })
                      .catch((e: Error) => onNotify(e.message, 'error'))
                  }
                >
                  <RotateCcw size={11} /> Restore
                </button>
              </div>
            </div>
          ))}
          {diffResult && (
            <div className="section-card">
              <strong>Diff Result</strong>
              <pre style={{ margin: 0, fontSize: 10.5, whiteSpace: 'pre-wrap' }}>
                {diffResult.summaryText}
              </pre>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="side-panel">
      <div className="panel-header">
        <span>Governance</span>
        <ShieldCheck size={14} />
      </div>
      <div className="panel-content">
        <button
          className="btn primary sm"
          onClick={() =>
            void ApiClient.evaluateGovernance(projectId, activeDiagramId ?? undefined)
              .then((res) => {
                setReport(res);
                onNotify(
                  `Evaluated ${res.rulesEvaluated} rules: ${res.errorCount} error(s), ${res.warningCount} warning(s)`,
                  res.errorCount > 0 ? 'warning' : 'success',
                );
              })
              .catch((e: Error) => onNotify(e.message, 'error'))
          }
        >
          <ShieldCheck size={13} /> Run Validation
        </button>
        {rules.map((r) => (
          <div key={r.id} className="section-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 11.5 }}>
                <input
                  type="checkbox"
                  style={{ width: 'auto' }}
                  checked={r.enabled}
                  onChange={(e) =>
                    void ApiClient.updateRule(r.id, { enabled: e.target.checked }).then(async () =>
                      setRules(await ApiClient.listRules(projectId)),
                    )
                  }
                />
                {r.name}
              </label>
              <span className={`badge ${r.severity}`}>{r.severity}</span>
            </div>
          </div>
        ))}
        {report && (
          <div className="section-card">
            <div style={{ display: 'flex', gap: 6 }}>
              <span className="badge error">{report.errorCount} Err</span>
              <span className="badge warning">{report.warningCount} Warn</span>
              <span className="badge info">{report.infoCount} Info</span>
            </div>
            <small style={{ color: 'var(--text-muted)', fontSize: 10 }}>{report.note}</small>
            {report.findings.map((f) => (
              <div
                key={f.id}
                className="list-item"
                onClick={() => onHighlightComponents([...f.componentIds])}
              >
                <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
                  <AlertTriangle size={12} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span style={{ fontSize: 11 }}>{f.message}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
