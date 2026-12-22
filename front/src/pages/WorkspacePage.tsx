import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Copy,
  Download,
  FolderOpen,
  Moon,
  Plus,
  Search,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ConfirmDialog,
  ImportMarkdownModal,
  NewProjectModal,
} from '../components/StudioModals';
import { ApiClient } from '../services/ApiClient';
import { VisualExportService } from '../services/VisualExportService';
import { useStudioStore } from '../stores/useStudioStore';
import type { ProjectDto } from '../types/models';

/**
 * Workspace & Project Manager landing page.
 */
export function WorkspacePage(): React.JSX.Element {
  const navigate = useNavigate();
  const { theme, toggleTheme, pushToast } = useStudioStore();
  const [projects, setProjects] = useState<ProjectDto[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectDto | null>(null);

  const loadProjects = React.useCallback(async (query?: string): Promise<void> => {
    setLoading(true);
    try {
      const page = await ApiClient.listProjects(query);
      setProjects([...page.items]);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to load projects', 'error');
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void loadProjects(search);
  }, [loadProjects, search]);

  const handleRestoreBackup = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const res = await ApiClient.restoreBackup(parsed);
      pushToast('Backup restored successfully', 'success');
      await loadProjects(search);
      navigate(`/projects/${res.projectId}`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Invalid backup file', 'error');
    }
  };

  return (
    <div className="workspace-page">
      <header className="studio-header">
        <Link to="/" className="brand">
          <span>◈</span>
          <span>Architecture Studio</span>
          <span className="badge">v1.0</span>
        </Link>
        <div className="header-actions">
          <button className="btn ghost sm" onClick={toggleTheme} title="Toggle theme">
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>
      </header>

      <main className="workspace-content">
        <div className="workspace-toolbar">
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Projects</h2>
            <small style={{ color: 'var(--text-muted)' }}>
              Local-first software architecture modeling, versioning, and documentation.
            </small>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button className="btn" onClick={() => setShowImport(true)}>
              <Upload size={14} /> Import MD / Mermaid
            </button>
            <button
              className="btn"
              onClick={() =>
                void ApiClient.downloadApplicationBackup().then((data) => {
                  VisualExportService.download(
                    'architecture-studio-backup.json',
                    JSON.stringify(data, null, 2),
                    'application/json',
                  );
                  pushToast('Full application backup downloaded', 'success');
                })
              }
            >
              <Download size={14} /> Full Backup
            </button>
            <label className="btn">
              <Download size={14} /> Restore Backup
              <input
                type="file"
                accept=".json"
                style={{ display: 'none' }}
                onChange={(e) => void handleRestoreBackup(e.target.files?.[0])}
              />
            </label>
            <button className="btn primary" onClick={() => setShowNew(true)}>
              <Plus size={14} /> New Project
            </button>
          </div>
        </div>

        <div style={{ position: 'relative', maxWidth: 380 }}>
          <Search
            size={14}
            style={{
              position: 'absolute',
              left: 8,
              top: 8,
              color: 'var(--text-muted)',
              pointerEvents: 'none',
            }}
          />
          <input
            style={{ paddingLeft: 28 }}
            placeholder="Search projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="empty-state">Loading projects...</div>
        ) : projects.length === 0 ? (
          <div className="empty-state">
            <FolderOpen size={28} />
            <div>No projects yet. Create a project or import a Markdown/Mermaid architecture document.</div>
          </div>
        ) : (
          <div className="project-grid">
            {projects.map((p) => (
              <div key={p.id} className="project-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3>{p.name}</h3>
                  <span className="badge">r{p.revision}</span>
                </div>
                <p>{p.description || 'No description.'}</p>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {p.tags.map((tag) => (
                    <span key={tag} className="badge info">
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="card-actions">
                  <button
                    className="btn primary sm"
                    onClick={() => navigate(`/projects/${p.id}`)}
                  >
                    Open Studio
                  </button>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      className="btn ghost sm"
                      title="Duplicate project"
                      onClick={() =>
                        void ApiClient.duplicateProject(p.id).then(async () => {
                          pushToast('Project duplicated', 'success');
                          await loadProjects(search);
                        })
                      }
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      className="btn ghost sm"
                      title="Download JSON backup"
                      onClick={() =>
                        void ApiClient.downloadBackup(p.id).then((data) => {
                          VisualExportService.download(
                            `${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-backup.json`,
                            JSON.stringify(data, null, 2),
                            'application/json',
                          );
                        })
                      }
                    >
                      <Download size={13} />
                    </button>
                    <button
                      className="btn ghost sm danger"
                      title="Delete project"
                      onClick={() => setDeleteTarget(p)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {showNew && (
        <NewProjectModal
          onClose={() => setShowNew(false)}
          onCreate={async (name, description, tags) => {
            const created = await ApiClient.createProject({ name, description, tags });
            pushToast(`Created "${created.name}"`, 'success');
            navigate(`/projects/${created.id}`);
          }}
        />
      )}

      {showImport && (
        <ImportMarkdownModal
          onClose={() => setShowImport(false)}
          onImported={(res) => {
            pushToast(`Imported ${res.diagramIds.length} diagram(s)`, 'success');
            navigate(`/projects/${res.projectId}`);
          }}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete Project"
          message={`Permanently delete "${deleteTarget.name}" and all its diagrams, documentation, and snapshots?`}
          confirmLabel="Delete"
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => {
            void ApiClient.deleteProject(deleteTarget.id).then(async () => {
              pushToast('Project deleted', 'success');
              await loadProjects(search);
            });
          }}
        />
      )}
    </div>
  );
}
