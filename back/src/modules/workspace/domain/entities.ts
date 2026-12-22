import { ValidationError } from '../../../shared/domain/errors';
import { DomainConstants, IdentifierGuard } from '../../../shared/domain/types';

/**
 * Snapshot shape for a Workspace aggregate.
 */
export interface WorkspaceProps {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Workspace aggregate root grouping related architecture projects.
 */
export class Workspace {
  private constructor(private readonly props: WorkspaceProps) {}

  /**
   * Creates or reconstitutes a validated Workspace aggregate.
   */
  public static create(props: WorkspaceProps): Workspace {
    const id = IdentifierGuard.assertNonEmpty(props.id, 'Workspace ID');
    const name = props.name.trim();
    if (name.length === 0) {
      throw new ValidationError('Workspace name is required');
    }
    if (name.length > DomainConstants.MAX_NAME_LENGTH) {
      throw new ValidationError(`Workspace name exceeds ${DomainConstants.MAX_NAME_LENGTH} characters`);
    }
    return new Workspace({
      id,
      name,
      description: props.description.trim(),
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
    });
  }

  /**
   * Returns a renamed copy with an updated timestamp.
   */
  public rename(name: string, description: string, updatedAt: string): Workspace {
    return Workspace.create({ ...this.props, name, description, updatedAt });
  }

  /**
   * Returns an immutable DTO snapshot of the workspace.
   */
  public toProps(): WorkspaceProps {
    return { ...this.props };
  }
}

/**
 * Configurable Obsidian Vault folder structure for a project.
 */
export interface ObsidianStructure {
  readonly home: string;
  readonly architecture: string;
  readonly boundedContexts: string;
  readonly executionFlows: string;
  readonly dependencies: string;
  readonly domain: string;
  readonly application: string;
  readonly infrastructure: string;
  readonly database: string;
  readonly decisions: string;
  readonly glossary: string;
  readonly documentation: string;
  readonly versions: string;
  readonly assets: string;
}

/**
 * Default Obsidian Vault folder mapping.
 */
export const DEFAULT_OBSIDIAN_STRUCTURE: ObsidianStructure = {
  home: 'Home.md',
  architecture: 'Architecture',
  boundedContexts: 'Bounded Contexts',
  executionFlows: 'Execution Flows',
  dependencies: 'Dependencies',
  domain: 'Domain',
  application: 'Application',
  infrastructure: 'Infrastructure',
  database: 'Database',
  decisions: 'Decisions',
  glossary: 'Ubiquitous Language',
  documentation: 'Documentation',
  versions: 'Versions',
  assets: 'Assets',
};

/**
 * Per-project configuration value object.
 */
export interface ProjectSettingsProps {
  readonly id: string;
  readonly projectId: string;
  readonly defaultTheme: 'dark' | 'light';
  readonly defaultLayoutDirection: 'RIGHT' | 'DOWN' | 'LEFT' | 'UP';
  readonly layerOrder: readonly string[];
  readonly obsidianStructure: ObsidianStructure;
  readonly autosaveIntervalMs: number;
  readonly extra: Readonly<Record<string, unknown>>;
  readonly updatedAt: string;
}

/**
 * Snapshot shape for a Project aggregate root.
 */
export interface ProjectProps {
  readonly id: string;
  readonly workspaceId: string;
  readonly name: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly revision: number;
  readonly lastOpenedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Project aggregate root enforcing naming, tag, and revision invariants.
 */
export class Project {
  private constructor(private readonly props: ProjectProps) {}

  /**
   * Creates or reconstitutes a validated Project aggregate.
   */
  public static create(props: ProjectProps): Project {
    const id = IdentifierGuard.assertNonEmpty(props.id, 'Project ID');
    const workspaceId = IdentifierGuard.assertNonEmpty(props.workspaceId, 'Workspace ID');
    const name = props.name.trim();
    if (name.length === 0) {
      throw new ValidationError('Project name is required');
    }
    if (name.length > DomainConstants.MAX_NAME_LENGTH) {
      throw new ValidationError(`Project name exceeds ${DomainConstants.MAX_NAME_LENGTH} characters`);
    }
    if (!Number.isInteger(props.revision) || props.revision < 1) {
      throw new ValidationError('Project revision must be a positive integer');
    }
    const cleanTags = Array.from(
      new Set(props.tags.map((t) => t.trim()).filter((t) => t.length > 0)),
    );
    return new Project({
      id,
      workspaceId,
      name,
      description: props.description.trim(),
      tags: cleanTags,
      revision: props.revision,
      lastOpenedAt: props.lastOpenedAt,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
    });
  }

  /**
   * Updates mutable project metadata and increments the optimistic revision.
   */
  public update(
    patch: {
      readonly name?: string | undefined;
      readonly description?: string | undefined;
      readonly tags?: readonly string[] | undefined;
      readonly workspaceId?: string | undefined;
      readonly lastOpenedAt?: string | null | undefined;
    },
    updatedAt: string,
  ): Project {
    return Project.create({
      ...this.props,
      name: patch.name ?? this.props.name,
      description: patch.description ?? this.props.description,
      tags: patch.tags ?? this.props.tags,
      workspaceId: patch.workspaceId ?? this.props.workspaceId,
      lastOpenedAt: patch.lastOpenedAt !== undefined ? patch.lastOpenedAt : this.props.lastOpenedAt,
      revision: this.props.revision + 1,
      updatedAt,
    });
  }

  /**
   * Returns an immutable DTO snapshot of the project.
   */
  public toProps(): ProjectProps {
    return { ...this.props, tags: [...this.props.tags] };
  }
}

/**
 * Hierarchical folder entity inside a project.
 */
export interface FolderProps {
  readonly id: string;
  readonly projectId: string;
  readonly parentId: string | null;
  readonly name: string;
  readonly sortOrder: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Folder entity enforcing valid names and parent references (no self-parenting).
 */
export class Folder {
  private constructor(private readonly props: FolderProps) {}

  /**
   * Creates or reconstitutes a validated Folder entity.
   */
  public static create(props: FolderProps): Folder {
    const id = IdentifierGuard.assertNonEmpty(props.id, 'Folder ID');
    const projectId = IdentifierGuard.assertNonEmpty(props.projectId, 'Project ID');
    const name = props.name.trim();
    if (name.length === 0) {
      throw new ValidationError('Folder name is required');
    }
    if (props.parentId === id) {
      throw new ValidationError('A folder cannot be its own parent');
    }
    return new Folder({
      ...props,
      id,
      projectId,
      name,
    });
  }

  /**
   * Returns an immutable snapshot of the folder.
   */
  public toProps(): FolderProps {
    return { ...this.props };
  }
}
