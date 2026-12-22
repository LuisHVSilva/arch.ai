import type { IClock, IIdGenerator, ITransactionContext, IUnitOfWork } from '../../../shared/application/ports';
import { ConcurrencyError, NotFoundError } from '../../../shared/domain/errors';
import {
  DomainConstants,
  type ExactPartial,
  type PageQuery,
  type PaginatedResult,
} from '../../../shared/domain/types';
import {
  DEFAULT_OBSIDIAN_STRUCTURE,
  Folder,
  Project,
  Workspace,
  type FolderProps,
  type ProjectProps,
  type ProjectSettingsProps,
  type WorkspaceProps,
} from '../domain/entities';

/**
 * Repository port for Workspace persistence.
 */
export interface IWorkspaceRepository {
  list(): Promise<Workspace[]>;
  findById(id: string, tx?: ITransactionContext): Promise<Workspace | null>;
  save(workspace: Workspace, tx?: ITransactionContext): Promise<void>;
  remove(id: string, tx?: ITransactionContext): Promise<void>;
}

/**
 * Repository port for Project, Folder, and ProjectSettings persistence.
 */
export interface IProjectRepository {
  list(query: PageQuery & { readonly workspaceId?: string | undefined }): Promise<PaginatedResult<Project>>;
  listAll(workspaceId?: string): Promise<Project[]>;
  listRecent(limit: number): Promise<Project[]>;
  findById(id: string, tx?: ITransactionContext): Promise<Project | null>;
  create(project: Project, settings: ProjectSettingsProps, tx?: ITransactionContext): Promise<void>;
  update(project: Project, tx?: ITransactionContext): Promise<void>;
  remove(id: string, tx?: ITransactionContext): Promise<void>;
  getSettings(projectId: string, tx?: ITransactionContext): Promise<ProjectSettingsProps | null>;
  saveSettings(settings: ProjectSettingsProps, tx?: ITransactionContext): Promise<void>;
  listFolders(projectId: string, tx?: ITransactionContext): Promise<Folder[]>;
  findFolderById(id: string, tx?: ITransactionContext): Promise<Folder | null>;
  saveFolder(folder: Folder, tx?: ITransactionContext): Promise<void>;
  removeFolder(id: string, tx?: ITransactionContext): Promise<void>;
  duplicateProjectDeep(sourceProjectId: string, targetProject: Project, nowIso: string, tx?: ITransactionContext): Promise<void>;
}

/**
 * Application service coordinating workspace, project, folder, and settings use cases.
 */
export class WorkspaceUseCases {
  public constructor(
    private readonly workspaces: IWorkspaceRepository,
    private readonly projects: IProjectRepository,
    private readonly unitOfWork: IUnitOfWork,
    private readonly clock: IClock,
    private readonly ids: IIdGenerator,
  ) {}

  /**
   * Lists all workspaces.
   */
  public async listWorkspaces(): Promise<WorkspaceProps[]> {
    const items = await this.workspaces.list();
    return items.map((w) => w.toProps());
  }

  /**
   * Creates a new workspace.
   */
  public async createWorkspace(input: {
    readonly name: string;
    readonly description?: string | undefined;
  }): Promise<WorkspaceProps> {
    const now = this.clock.nowIso();
    const workspace = Workspace.create({
      id: this.ids.nextId(),
      name: input.name,
      description: input.description ?? '',
      createdAt: now,
      updatedAt: now,
    });
    await this.workspaces.save(workspace);
    return workspace.toProps();
  }

  /**
   * Updates an existing workspace.
   */
  public async updateWorkspace(
    id: string,
    input: { readonly name?: string | undefined; readonly description?: string | undefined },
  ): Promise<WorkspaceProps> {
    const existing = await this.workspaces.findById(id);
    if (!existing) {
      throw new NotFoundError('Workspace', id);
    }
    const current = existing.toProps();
    const updated = existing.rename(
      input.name ?? current.name,
      input.description ?? current.description,
      this.clock.nowIso(),
    );
    await this.workspaces.save(updated);
    return updated.toProps();
  }

  /**
   * Deletes a workspace and cascades its projects.
   */
  public async deleteWorkspace(id: string): Promise<void> {
    const existing = await this.workspaces.findById(id);
    if (!existing) {
      throw new NotFoundError('Workspace', id);
    }
    await this.workspaces.remove(id);
  }

  /**
   * Lists projects with pagination, filtering, sorting, and search.
   */
  public async listProjects(
    query: PageQuery & { readonly workspaceId?: string | undefined },
  ): Promise<PaginatedResult<ProjectProps>> {
    const page = await this.projects.list(query);
    return {
      ...page,
      items: page.items.map((p) => p.toProps()),
    };
  }

  /**
   * Lists recently opened projects.
   */
  public async listRecentProjects(limit = 10): Promise<ProjectProps[]> {
    const items = await this.projects.listRecent(Math.max(1, Math.min(limit, 50)));
    return items.map((p) => p.toProps());
  }

  /**
   * Returns a project by ID and updates its lastOpenedAt timestamp.
   */
  public async getProject(id: string): Promise<{
    readonly project: ProjectProps;
    readonly settings: ProjectSettingsProps;
    readonly folders: readonly FolderProps[];
  }> {
    const existing = await this.projects.findById(id);
    if (!existing) {
      throw new NotFoundError('Project', id);
    }
    const settings =
      (await this.projects.getSettings(id)) ?? this.buildDefaultSettings(id, this.clock.nowIso());
    const folders = await this.projects.listFolders(id);
    return {
      project: existing.toProps(),
      settings,
      folders: folders.map((f) => f.toProps()),
    };
  }

  /**
   * Creates a new project with default settings inside a transaction.
   */
  public async createProject(input: {
    readonly workspaceId?: string | undefined;
    readonly name: string;
    readonly description?: string | undefined;
    readonly tags?: readonly string[] | undefined;
  }): Promise<ProjectProps> {
    const workspaceId = input.workspaceId ?? DomainConstants.DEFAULT_WORKSPACE_ID;
    const now = this.clock.nowIso();
    const project = Project.create({
      id: this.ids.nextId(),
      workspaceId,
      name: input.name,
      description: input.description ?? '',
      tags: input.tags ?? [],
      revision: 1,
      lastOpenedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    const settings = this.buildDefaultSettings(project.toProps().id, now);
    await this.unitOfWork.runInTransaction(async (tx) => {
      const ws = await this.workspaces.findById(workspaceId, tx);
      if (!ws) {
        throw new NotFoundError('Workspace', workspaceId);
      }
      await this.projects.create(project, settings, tx);
    });
    return project.toProps();
  }

  /**
   * Updates a project with optional optimistic concurrency checking.
   */
  public async updateProject(
    id: string,
    input: {
      readonly name?: string | undefined;
      readonly description?: string | undefined;
      readonly tags?: readonly string[] | undefined;
      readonly workspaceId?: string | undefined;
      readonly expectedRevision?: number | undefined;
      readonly markOpened?: boolean | undefined;
    },
  ): Promise<ProjectProps> {
    return this.unitOfWork.runInTransaction(async (tx) => {
      const existing = await this.projects.findById(id, tx);
      if (!existing) {
        throw new NotFoundError('Project', id);
      }
      const current = existing.toProps();
      if (input.expectedRevision !== undefined && current.revision !== input.expectedRevision) {
        throw new ConcurrencyError('Project', id, input.expectedRevision, current.revision);
      }
      const now = this.clock.nowIso();
      const updated = existing.update(
        {
          name: input.name,
          description: input.description,
          tags: input.tags,
          workspaceId: input.workspaceId,
          lastOpenedAt: input.markOpened ? now : undefined,
        },
        now,
      );
      await this.projects.update(updated, tx);
      return updated.toProps();
    });
  }

  /**
   * Duplicates a project along with its folders, components, diagrams, docs, ADRs, glossary, and rules.
   */
  public async duplicateProject(id: string, newName?: string): Promise<ProjectProps> {
    return this.unitOfWork.runInTransaction(async (tx) => {
      const existing = await this.projects.findById(id, tx);
      if (!existing) {
        throw new NotFoundError('Project', id);
      }
      const current = existing.toProps();
      const now = this.clock.nowIso();
      const copy = Project.create({
        id: this.ids.nextId(),
        workspaceId: current.workspaceId,
        name: newName?.trim() || `${current.name} (Copy)`,
        description: current.description,
        tags: current.tags,
        revision: 1,
        lastOpenedAt: now,
        createdAt: now,
        updatedAt: now,
      });
      await this.projects.duplicateProjectDeep(id, copy, now, tx);
      return copy.toProps();
    });
  }

  /**
   * Deletes a project and all owned relational records.
   */
  public async deleteProject(id: string): Promise<void> {
    const existing = await this.projects.findById(id);
    if (!existing) {
      throw new NotFoundError('Project', id);
    }
    await this.projects.remove(id);
  }

  /**
   * Updates settings for a project.
   */
  public async updateSettings(
    projectId: string,
    patch: ExactPartial<Omit<ProjectSettingsProps, 'id' | 'projectId' | 'updatedAt'>>,
  ): Promise<ProjectSettingsProps> {
    const existing = await this.projects.findById(projectId);
    if (!existing) {
      throw new NotFoundError('Project', projectId);
    }
    const now = this.clock.nowIso();
    const current = (await this.projects.getSettings(projectId)) ?? this.buildDefaultSettings(projectId, now);
    const updated: ProjectSettingsProps = {
      id: current.id,
      projectId,
      defaultTheme: patch.defaultTheme ?? current.defaultTheme,
      defaultLayoutDirection: patch.defaultLayoutDirection ?? current.defaultLayoutDirection,
      layerOrder: patch.layerOrder ?? current.layerOrder,
      obsidianStructure: patch.obsidianStructure ?? current.obsidianStructure,
      autosaveIntervalMs: patch.autosaveIntervalMs ?? current.autosaveIntervalMs,
      extra: patch.extra ?? current.extra,
      updatedAt: now,
    };
    await this.projects.saveSettings(updated);
    return updated;
  }

  /**
   * Lists all folders inside a project.
   */
  public async listFolders(projectId: string): Promise<FolderProps[]> {
    const folders = await this.projects.listFolders(projectId);
    return folders.map((f) => f.toProps());
  }

  /**
   * Creates a folder or subfolder inside a project.
   */
  public async createFolder(
    projectId: string,
    input: { readonly name: string; readonly parentId?: string | null | undefined; readonly sortOrder?: number | undefined },
  ): Promise<FolderProps> {
    const existingProject = await this.projects.findById(projectId);
    if (!existingProject) {
      throw new NotFoundError('Project', projectId);
    }
    const now = this.clock.nowIso();
    const folder = Folder.create({
      id: this.ids.nextId(),
      projectId,
      parentId: input.parentId ?? null,
      name: input.name,
      sortOrder: input.sortOrder ?? 0,
      createdAt: now,
      updatedAt: now,
    });
    await this.projects.saveFolder(folder);
    return folder.toProps();
  }

  /**
   * Renames or moves a folder.
   */
  public async updateFolder(
    folderId: string,
    input: { readonly name?: string | undefined; readonly parentId?: string | null | undefined; readonly sortOrder?: number | undefined },
  ): Promise<FolderProps> {
    const existing = await this.projects.findFolderById(folderId);
    if (!existing) {
      throw new NotFoundError('Folder', folderId);
    }
    const current = existing.toProps();
    const updated = Folder.create({
      ...current,
      name: input.name ?? current.name,
      parentId: input.parentId !== undefined ? input.parentId : current.parentId,
      sortOrder: input.sortOrder ?? current.sortOrder,
      updatedAt: this.clock.nowIso(),
    });
    await this.projects.saveFolder(updated);
    return updated.toProps();
  }

  /**
   * Deletes a folder (diagrams in the folder become ungrouped via ON DELETE SET NULL).
   */
  public async deleteFolder(folderId: string): Promise<void> {
    const existing = await this.projects.findFolderById(folderId);
    if (!existing) {
      throw new NotFoundError('Folder', folderId);
    }
    await this.projects.removeFolder(folderId);
  }

  /**
   * Builds default settings for a newly created project.
   */
  private buildDefaultSettings(projectId: string, nowIso: string): ProjectSettingsProps {
    return {
      id: this.ids.nextId(),
      projectId,
      defaultTheme: 'dark',
      defaultLayoutDirection: 'RIGHT',
      layerOrder: ['Domain', 'Application', 'Presentation', 'Infrastructure'],
      obsidianStructure: DEFAULT_OBSIDIAN_STRUCTURE,
      autosaveIntervalMs: 2000,
      extra: {},
      updatedAt: nowIso,
    };
  }
}
