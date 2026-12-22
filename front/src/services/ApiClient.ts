import type {
  AdrDto,
  ArchitectureComponentDto,
  ComponentRelationshipDto,
  DatabaseTableDto,
  DiagramDetailDto,
  DiagramDto,
  DiagramKind,
  DiagramStage,
  DiagramVersionDto,
  DocumentationPageDto,
  FolderDto,
  GlossaryTermDto,
  GovernanceReportDto,
  GovernanceRuleDto,
  ImportPreviewDto,
  PaginatedDto,
  ProjectDto,
  ProjectSettingsDto,
  SnapshotDiffDto,
  WorkspaceDto,
} from '../types/models';

/**
 * Typed HTTP client targeting the Architecture Studio REST API v1.
 */
export class ApiClient {
  private static readonly BASE = '/api/v1';

  /**
   * Executes a JSON HTTP request and throws a descriptive Error on non-2xx responses.
   */
  private static async request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${this.BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    if (!response.ok) {
      let message = `HTTP ${response.status}`;
      try {
        const body = (await response.json()) as { error?: { message?: string } };
        if (body?.error?.message) {
          message = body.error.message;
        }
      } catch {
        const text = await response.text().catch(() => '');
        if (text) message = text;
      }
      throw new Error(message);
    }
    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  public static async health(): Promise<{ status: string; version: string }> {
    return this.request('/health');
  }

  public static async listWorkspaces(): Promise<WorkspaceDto[]> {
    return this.request('/workspaces');
  }

  public static async createWorkspace(name: string, description = ''): Promise<WorkspaceDto> {
    return this.request('/workspaces', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    });
  }

  public static async listProjects(search?: string): Promise<PaginatedDto<ProjectDto>> {
    const qs = search ? `?search=${encodeURIComponent(search)}` : '';
    return this.request(`/projects${qs}`);
  }

  public static async listRecentProjects(): Promise<ProjectDto[]> {
    return this.request('/projects/recent');
  }

  public static async getProject(
    projectId: string,
  ): Promise<{ project: ProjectDto; settings: ProjectSettingsDto; folders: FolderDto[] }> {
    return this.request(`/projects/${encodeURIComponent(projectId)}`);
  }

  public static async createProject(input: {
    name: string;
    description?: string | undefined;
    workspaceId?: string | undefined;
    tags?: string[] | undefined;
  }): Promise<ProjectDto> {
    return this.request('/projects', { method: 'POST', body: JSON.stringify(input) });
  }

  public static async updateProject(
    projectId: string,
    patch: Partial<{ name: string; description: string; tags: string[]; markOpened: boolean }>,
  ): Promise<ProjectDto> {
    return this.request(`/projects/${encodeURIComponent(projectId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  public static async duplicateProject(projectId: string, name?: string): Promise<ProjectDto> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/duplicate`, {
      method: 'POST',
      body: JSON.stringify(name ? { name } : {}),
    });
  }

  public static async deleteProject(projectId: string): Promise<void> {
    return this.request(`/projects/${encodeURIComponent(projectId)}`, { method: 'DELETE' });
  }

  public static async updateSettings(
    projectId: string,
    patch: Partial<Pick<ProjectSettingsDto, 'defaultTheme' | 'defaultLayoutDirection' | 'layerOrder' | 'autosaveIntervalMs'>>,
  ): Promise<ProjectSettingsDto> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/settings`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  }

  public static async createFolder(projectId: string, name: string, parentId: string | null = null): Promise<FolderDto> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/folders`, {
      method: 'POST',
      body: JSON.stringify({ name, parentId }),
    });
  }

  public static async deleteFolder(folderId: string): Promise<void> {
    return this.request(`/folders/${encodeURIComponent(folderId)}`, { method: 'DELETE' });
  }

  public static async listDiagrams(projectId: string): Promise<DiagramDto[]> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/diagrams`);
  }

  public static async createDiagram(
    projectId: string,
    input: { name: string; kind: DiagramKind; stage?: DiagramStage; folderId?: string | null },
  ): Promise<DiagramDto> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/diagrams`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  public static async getDiagramDetail(diagramId: string): Promise<DiagramDetailDto> {
    return this.request(`/diagrams/${encodeURIComponent(diagramId)}`);
  }

  public static async saveDiagramGraph(
    diagramId: string,
    payload: {
      expectedRevision?: number | undefined;
      name?: string | undefined;
      folderId?: string | null | undefined;
      kind?: DiagramKind | undefined;
      stage?: DiagramStage | undefined;
      notes?: string | undefined;
      nodes: readonly {
        id: string;
        componentId: string;
        parentNodeId: string | null;
        x: number;
        y: number;
        width: number;
        height: number;
        zIndex: number;
        style: Readonly<Record<string, unknown>>;
        isCollapsed: boolean;
      }[];
      edges: readonly {
        id: string;
        relationshipId: string;
        sourceNodeId: string;
        targetNodeId: string;
        labelOverride: string | null;
        edgeOrder: number;
        style: Readonly<Record<string, unknown>>;
        waypoints: readonly { x: number; y: number }[];
      }[];
    },
  ): Promise<DiagramDetailDto> {
    return this.request(`/diagrams/${encodeURIComponent(diagramId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  public static async duplicateDiagram(
    diagramId: string,
    input?: { name?: string; stage?: DiagramStage },
  ): Promise<DiagramDetailDto> {
    return this.request(`/diagrams/${encodeURIComponent(diagramId)}/duplicate`, {
      method: 'POST',
      body: JSON.stringify(input ?? {}),
    });
  }

  public static async deleteDiagram(diagramId: string): Promise<void> {
    return this.request(`/diagrams/${encodeURIComponent(diagramId)}`, { method: 'DELETE' });
  }

  public static async exportDiagramText(
    diagramId: string,
    format: 'markdown' | 'mermaid',
  ): Promise<string> {
    const res = await fetch(`${this.BASE}/diagrams/${encodeURIComponent(diagramId)}/export?format=${format}`);
    if (!res.ok) throw new Error(`Export failed: HTTP ${res.status}`);
    return res.text();
  }

  public static async listComponents(projectId: string): Promise<ArchitectureComponentDto[]> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/components`);
  }

  public static async createComponent(
    projectId: string,
    input: {
      name: string;
      componentType: string;
      layer?: string;
      moduleName?: string;
      description?: string;
      sourcePath?: string;
    },
  ): Promise<ArchitectureComponentDto> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/components`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  public static async updateComponent(
    componentId: string,
    patch: Partial<{
      name: string;
      componentType: string;
      layer: string;
      moduleName: string;
      stereotype: string;
      description: string;
      sourcePath: string;
      sourceSymbol: string;
      tags: string[];
      attributes: ArchitectureComponentDto['attributes'];
      methods: ArchitectureComponentDto['methods'];
    }>,
  ): Promise<ArchitectureComponentDto> {
    return this.request(`/components/${encodeURIComponent(componentId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  public static async getComponentUsage(componentId: string): Promise<Array<{ id: string; name: string }>> {
    return this.request(`/components/${encodeURIComponent(componentId)}/usage`);
  }

  public static async listRelationships(projectId: string): Promise<ComponentRelationshipDto[]> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/relationships`);
  }

  public static async createRelationship(
    projectId: string,
    input: {
      sourceComponentId: string;
      targetComponentId: string;
      relationshipType: string;
      label?: string;
    },
  ): Promise<ComponentRelationshipDto> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/relationships`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  public static async updateRelationship(
    relationshipId: string,
    patch: Partial<{ relationshipType: string; label: string; multiplicitySource: string; multiplicityTarget: string }>,
  ): Promise<ComponentRelationshipDto> {
    return this.request(`/relationships/${encodeURIComponent(relationshipId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  public static async listTables(projectId: string): Promise<DatabaseTableDto[]> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/tables`);
  }

  public static async createTable(
    projectId: string,
    input: { tableName: string; description?: string; columns?: DatabaseTableDto['columns'] },
  ): Promise<DatabaseTableDto> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/tables`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  public static async deleteTable(tableId: string): Promise<void> {
    return this.request(`/tables/${encodeURIComponent(tableId)}`, { method: 'DELETE' });
  }

  public static async exportDdl(projectId: string, dialect: 'sqlite' | 'postgresql'): Promise<string> {
    const res = await fetch(`${this.BASE}/projects/${encodeURIComponent(projectId)}/ddl?dialect=${dialect}`);
    if (!res.ok) throw new Error(`DDL export failed: HTTP ${res.status}`);
    return res.text();
  }

  public static async listVersions(projectId: string, diagramId?: string): Promise<DiagramVersionDto[]> {
    const qs = diagramId ? `?diagramId=${encodeURIComponent(diagramId)}` : '';
    return this.request(`/projects/${encodeURIComponent(projectId)}/versions${qs}`);
  }

  public static async createSnapshot(
    diagramId: string,
    input: { versionName: string; message?: string; stage?: DiagramStage },
  ): Promise<DiagramVersionDto> {
    return this.request(`/diagrams/${encodeURIComponent(diagramId)}/versions`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  public static async compareVersion(versionId: string): Promise<SnapshotDiffDto> {
    return this.request(`/versions/${encodeURIComponent(versionId)}/compare`);
  }

  public static async restoreVersion(versionId: string): Promise<DiagramVersionDto> {
    return this.request(`/versions/${encodeURIComponent(versionId)}/restore`, { method: 'POST' });
  }

  public static async listDocs(projectId: string): Promise<DocumentationPageDto[]> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/docs`);
  }

  public static async createDoc(
    projectId: string,
    input: { title: string; pageType?: DocumentationPageDto['pageType']; bodyMarkdown?: string },
  ): Promise<DocumentationPageDto> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/docs`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  public static async updateDoc(
    pageId: string,
    patch: Partial<{ title: string; bodyMarkdown: string; tags: string[] }>,
  ): Promise<DocumentationPageDto> {
    return this.request(`/docs/${encodeURIComponent(pageId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  public static async deleteDoc(pageId: string): Promise<void> {
    return this.request(`/docs/${encodeURIComponent(pageId)}`, { method: 'DELETE' });
  }

  public static async listAdrs(projectId: string): Promise<AdrDto[]> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/adrs`);
  }

  public static async createAdr(
    projectId: string,
    input: { title: string; status?: AdrDto['status']; contextMd?: string; decisionMd?: string; consequencesMd?: string },
  ): Promise<AdrDto> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/adrs`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  public static async deleteAdr(adrId: string): Promise<void> {
    return this.request(`/adrs/${encodeURIComponent(adrId)}`, { method: 'DELETE' });
  }

  public static async listGlossary(projectId: string): Promise<GlossaryTermDto[]> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/glossary`);
  }

  public static async createGlossaryTerm(
    projectId: string,
    input: { term: string; definition?: string; boundedContext?: string },
  ): Promise<GlossaryTermDto> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/glossary`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  public static async deleteGlossaryTerm(termId: string): Promise<void> {
    return this.request(`/glossary/${encodeURIComponent(termId)}`, { method: 'DELETE' });
  }

  public static async listRules(projectId: string): Promise<GovernanceRuleDto[]> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/rules`);
  }

  public static async updateRule(
    ruleId: string,
    patch: Partial<{ enabled: boolean; severity: 'error' | 'warning' | 'info' }>,
  ): Promise<GovernanceRuleDto> {
    return this.request(`/rules/${encodeURIComponent(ruleId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }

  public static async evaluateGovernance(projectId: string, diagramId?: string): Promise<GovernanceReportDto> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/governance/evaluate`, {
      method: 'POST',
      body: JSON.stringify(diagramId ? { diagramId } : {}),
    });
  }

  public static async previewImport(rawText: string, fileName?: string): Promise<ImportPreviewDto> {
    return this.request('/import/preview', {
      method: 'POST',
      body: JSON.stringify({ rawText, fileName }),
    });
  }

  public static async importMarkdown(input: {
    rawText: string;
    fileName?: string;
    projectId?: string;
    newProjectName?: string;
    conflictStrategy?: 'reuse' | 'suffix';
  }): Promise<{ projectId: string; diagramIds: string[]; warningCount: number }> {
    return this.request('/import/markdown', { method: 'POST', body: JSON.stringify(input) });
  }

  public static async downloadBackup(projectId: string): Promise<unknown> {
    return this.request(`/projects/${encodeURIComponent(projectId)}/backup`);
  }

  public static async downloadWorkspaceBackup(workspaceId: string): Promise<unknown> {
    return this.request(`/workspaces/${encodeURIComponent(workspaceId)}/backup`);
  }

  public static async downloadApplicationBackup(): Promise<unknown> {
    return this.request('/backup/application');
  }

  public static async restoreBackup(envelope: unknown): Promise<{ projectId: string; restoredProjectIds: string[]; scope: string }> {
    return this.request('/backup/restore', { method: 'POST', body: JSON.stringify(envelope) });
  }

  public static async downloadObsidianVault(projectId: string): Promise<{ blob: Blob; fileName: string; brokenLinks: number }> {
    const res = await fetch(`${this.BASE}/projects/${encodeURIComponent(projectId)}/export/obsidian`);
    if (!res.ok) throw new Error(`Obsidian export failed: HTTP ${res.status}`);
    const disposition = res.headers.get('content-disposition') ?? '';
    const match = disposition.match(/filename="([^"]+)"/);
    const fileName = match?.[1] ?? 'obsidian-vault.zip';
    const brokenLinks = Number(res.headers.get('x-vault-broken-links') ?? '0');
    return { blob: await res.blob(), fileName, brokenLinks };
  }
}
