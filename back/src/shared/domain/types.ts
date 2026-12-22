/**
 * Supported specialized diagram kinds across Architecture Studio v1.0.
 */
export const DIAGRAM_KINDS = [
  'execution',
  'dependency',
  'uml',
  'erd',
  'sequence',
  'state',
  'clean',
  'hexagonal',
  'ddd',
  'c4',
  'free',
] as const;

export type DiagramKind = (typeof DIAGRAM_KINDS)[number];

/**
 * Supported lifecycle stages for a diagram.
 */
export const DIAGRAM_STAGES = ['AS-IS', 'TO-BE', 'BASELINE', 'DRAFT'] as const;

export type DiagramStage = (typeof DIAGRAM_STAGES)[number];

/**
 * Supported semantic component types in the central modeling engine.
 */
export const COMPONENT_TYPES = [
  'Route',
  'Middleware',
  'Controller',
  'Use Case',
  'Application Service',
  'Domain Service',
  'Entity',
  'Aggregate',
  'Aggregate Root',
  'Value Object',
  'Domain Event',
  'Port',
  'Interface',
  'Adapter',
  'Repository',
  'Model',
  'Database',
  'Database Table',
  'External API',
  'External System',
  'Actor',
  'Container',
  'Component',
  'Bounded Context',
  'State',
  'Enum',
  'Abstract Class',
  'Class',
  'Custom',
] as const;

export type ComponentType = (typeof COMPONENT_TYPES)[number];

/**
 * Supported semantic relationship types between components.
 */
export const RELATIONSHIP_TYPES = [
  'Dependency',
  'Invocation',
  'Implementation',
  'Inheritance',
  'Association',
  'Aggregation',
  'Composition',
  'Foreign Key',
  'Event Publication',
  'Event Subscription',
  'State Transition',
  'Data Flow',
  'Shared Kernel',
  'Customer/Supplier',
  'Conformist',
  'Anti-Corruption Layer',
  'Open Host Service',
  'Published Language',
  'Partnership',
  'Separate Ways',
  'Custom',
] as const;

export type RelationshipType = (typeof RELATIONSHIP_TYPES)[number];

/**
 * Architectural visibility modifiers for class attributes and methods.
 */
export const VISIBILITY_MODIFIERS = ['public', 'private', 'protected', 'package'] as const;

export type VisibilityModifier = (typeof VISIBILITY_MODIFIERS)[number];

/**
 * Documentation page categories.
 */
export const DOCUMENTATION_PAGE_TYPES = [
  'Page',
  'Module',
  'Entity',
  'Integration',
  'Note',
] as const;

export type DocumentationPageType = (typeof DOCUMENTATION_PAGE_TYPES)[number];

/**
 * Architecture Decision Record (ADR) statuses.
 */
export const ADR_STATUSES = [
  'Proposed',
  'Accepted',
  'Deprecated',
  'Superseded',
  'Rejected',
] as const;

export type AdrStatus = (typeof ADR_STATUSES)[number];

/**
 * Governance rule severities.
 */
export const RULE_SEVERITIES = ['error', 'warning', 'info'] as const;

export type RuleSeverity = (typeof RULE_SEVERITIES)[number];

/**
 * Supported governance rule types.
 */
export const RULE_TYPES = [
  'NO_CIRCULAR_DEPENDENCY',
  'FORBIDDEN_LAYER_DEPENDENCY',
  'FORBIDDEN_MODULE_DEPENDENCY',
  'DOMAIN_NO_INFRASTRUCTURE',
  'DOMAIN_NO_FRAMEWORK',
  'APPLICATION_NO_CONCRETE_ADAPTER',
  'COMPONENT_REQUIRED_FIELDS',
  'VALID_RELATIONSHIP',
  'VALID_FOREIGN_KEY',
  'CARDINALITY_CONSISTENCY',
  'UNREACHABLE_STATE',
  'CUSTOM_LAYER_ORDER',
] as const;

export type RuleType = (typeof RULE_TYPES)[number];

/**
 * Pagination request parameters.
 */
export interface PageQuery {
  readonly page: number;
  readonly pageSize: number;
  readonly search?: string | undefined;
  readonly sortBy?: string | undefined;
  readonly sortOrder?: 'asc' | 'desc' | undefined;
}

/**
 * Paginated response envelope.
 */
export interface PaginatedResult<T> {
  readonly items: readonly T[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
  readonly totalPages: number;
}

/**
 * Constant defaults for query limits and identifier constraints.
 */
export class DomainConstants {
  public static readonly DEFAULT_PAGE = 1;
  public static readonly DEFAULT_PAGE_SIZE = 50;
  public static readonly MAX_PAGE_SIZE = 200;
  public static readonly MAX_NAME_LENGTH = 200;
  public static readonly MAX_ID_LENGTH = 128;
  public static readonly BACKUP_FORMAT_VERSION = '1.0.0';
  public static readonly ARCHITECTURE_FORMAT_VERSION = '1.0.0';
  public static readonly DEFAULT_WORKSPACE_ID = 'default-workspace';
  public static readonly DEFAULT_WORKSPACE_NAME = 'Default Workspace';
}

/**
 * Partial type compatible with exactOptionalPropertyTypes (allows explicit `undefined`).
 */
export type ExactPartial<T> = {
  [K in keyof T]?: T[K] | undefined;
};

/**
 * Reusable string validation utilities implemented as static class methods.
 */
export class IdentifierGuard {
  private static readonly UNSAFE_PATH_PATTERN = /(?:^|[\\/])\.\.(?:[\\/]|$)|[<>:"|?*]/;

  /**
   * Ensures an identifier is non-empty and within safe length limits.
   *
   * @param value Raw identifier string.
   * @param label Logical field label for errors.
   * @returns Trimmed identifier string.
   */
  public static assertNonEmpty(value: string, label: string): string {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      throw new Error(`${label} cannot be empty`);
    }
    if (trimmed.length > DomainConstants.MAX_ID_LENGTH) {
      throw new Error(`${label} exceeds maximum length of ${DomainConstants.MAX_ID_LENGTH}`);
    }
    return trimmed;
  }

  /**
   * Converts a display name into a filesystem-safe slug without path traversal tokens.
   *
   * @param input Display name.
   * @returns Safe slug suitable for filenames and Obsidian wikilinks.
   */
  public static toSafeSlug(input: string): string {
    const normalized = input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return normalized.length > 0 ? normalized.slice(0, 80) : 'untitled';
  }

  /**
   * Returns true if a relative path contains no traversal segments, illegal characters, or control bytes.
   *
   * @param relativePath Candidate relative path.
   */
  public static isSafeRelativePath(relativePath: string): boolean {
    if (relativePath.startsWith('/') || relativePath.startsWith('\\')) {
      return false;
    }
    for (let i = 0; i < relativePath.length; i += 1) {
      if (relativePath.charCodeAt(i) < 32) {
        return false;
      }
    }
    return !this.UNSAFE_PATH_PATTERN.test(relativePath);
  }
}
