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

export const DIAGRAM_STAGES = ['AS-IS', 'TO-BE', 'BASELINE', 'DRAFT'] as const;
export type DiagramStage = (typeof DIAGRAM_STAGES)[number];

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

export const LAYERS = ['', 'Domain', 'Application', 'Presentation', 'Infrastructure'] as const;

export const VISIBILITY_MODIFIERS = ['public', 'private', 'protected', 'package'] as const;
export type VisibilityModifier = (typeof VISIBILITY_MODIFIERS)[number];

export interface WorkspaceDto {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ProjectDto {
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

export interface ProjectSettingsDto {
  readonly id: string;
  readonly projectId: string;
  readonly defaultTheme: 'dark' | 'light';
  readonly defaultLayoutDirection: 'RIGHT' | 'DOWN' | 'LEFT' | 'UP';
  readonly layerOrder: readonly string[];
  readonly autosaveIntervalMs: number;
  readonly updatedAt: string;
}

export interface FolderDto {
  readonly id: string;
  readonly projectId: string;
  readonly parentId: string | null;
  readonly name: string;
  readonly sortOrder: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface PaginatedDto<T> {
  readonly items: readonly T[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
  readonly totalPages: number;
}

export interface ComponentAttributeDto {
  readonly id: string;
  readonly componentId?: string | undefined;
  readonly name: string;
  readonly dataType: string;
  readonly visibility: VisibilityModifier;
  readonly isStatic: boolean;
  readonly isReadonly: boolean;
  readonly defaultValue: string | null;
  readonly description: string;
  readonly sortOrder: number;
}

export interface ComponentMethodDto {
  readonly id: string;
  readonly componentId?: string | undefined;
  readonly name: string;
  readonly parameters: readonly { readonly name: string; readonly type: string; readonly optional?: boolean | undefined }[];
  readonly returnType: string;
  readonly visibility: VisibilityModifier;
  readonly isStatic: boolean;
  readonly isAbstract: boolean;
  readonly description: string;
  readonly sortOrder: number;
}

export interface ArchitectureComponentDto {
  readonly id: string;
  readonly projectId: string;
  readonly stableKey: string;
  readonly name: string;
  readonly componentType: string;
  readonly layer: string;
  readonly moduleName: string;
  readonly stereotype: string;
  readonly description: string;
  readonly sourcePath: string;
  readonly sourceSymbol: string;
  readonly tags: readonly string[];
  readonly properties: Readonly<Record<string, unknown>>;
  readonly attributes: readonly ComponentAttributeDto[];
  readonly methods: readonly ComponentMethodDto[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ComponentRelationshipDto {
  readonly id: string;
  readonly projectId: string;
  readonly sourceComponentId: string;
  readonly targetComponentId: string;
  readonly relationshipType: string;
  readonly label: string;
  readonly description: string;
  readonly multiplicitySource: string;
  readonly multiplicityTarget: string;
  readonly properties: Readonly<Record<string, unknown>>;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DiagramNodeDto {
  readonly id: string;
  readonly diagramId: string;
  readonly componentId: string;
  readonly parentNodeId: string | null;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly zIndex: number;
  readonly style: Readonly<Record<string, unknown>>;
  readonly isCollapsed: boolean;
}

export interface DiagramEdgeDto {
  readonly id: string;
  readonly diagramId: string;
  readonly relationshipId: string;
  readonly sourceNodeId: string;
  readonly targetNodeId: string;
  readonly labelOverride: string | null;
  readonly edgeOrder: number;
  readonly style: Readonly<Record<string, unknown>>;
  readonly waypoints: readonly { readonly x: number; readonly y: number }[];
}

export interface DiagramDto {
  readonly id: string;
  readonly projectId: string;
  readonly folderId: string | null;
  readonly name: string;
  readonly kind: DiagramKind;
  readonly stage: DiagramStage;
  readonly notes: string;
  readonly metadata: Readonly<Record<string, unknown>>;
  readonly revision: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DiagramDetailDto {
  readonly diagram: DiagramDto;
  readonly nodes: readonly DiagramNodeDto[];
  readonly edges: readonly DiagramEdgeDto[];
  readonly components: readonly ArchitectureComponentDto[];
  readonly relationships: readonly ComponentRelationshipDto[];
}

export interface DatabaseColumnDto {
  readonly id: string;
  readonly tableId?: string | undefined;
  readonly columnName: string;
  readonly dataType: string;
  readonly isPrimaryKey: boolean;
  readonly isNullable: boolean;
  readonly isUnique: boolean;
  readonly defaultValue: string | null;
  readonly referencesTable: string | null;
  readonly referencesColumn: string | null;
  readonly description: string;
  readonly sortOrder: number;
}

export interface DatabaseTableDto {
  readonly id: string;
  readonly projectId: string;
  readonly componentId: string | null;
  readonly schemaName: string;
  readonly tableName: string;
  readonly description: string;
  readonly columns: readonly DatabaseColumnDto[];
  readonly constraints: readonly {
    readonly id: string;
    readonly constraintName: string;
    readonly constraintType: 'PRIMARY_KEY' | 'FOREIGN_KEY' | 'UNIQUE' | 'INDEX' | 'CHECK';
    readonly columns: readonly string[];
    readonly referencesTable: string | null;
    readonly referencesColumns: readonly string[];
    readonly expression: string | null;
  }[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DiagramVersionDto {
  readonly id: string;
  readonly projectId: string;
  readonly diagramId: string | null;
  readonly versionName: string;
  readonly versionNumber: number;
  readonly stage: DiagramStage;
  readonly message: string;
  readonly scope: 'diagram' | 'project';
  readonly snapshotJson: string;
  readonly createdAt: string;
}

export interface SnapshotDiffDto {
  readonly addedComponents: readonly { readonly id: string; readonly name: string }[];
  readonly removedComponents: readonly { readonly id: string; readonly name: string }[];
  readonly modifiedComponents: readonly { readonly id: string; readonly name: string; readonly changes: readonly { readonly field: string; readonly before: unknown; readonly after: unknown }[] }[];
  readonly addedRelationships: readonly { readonly id: string; readonly label: string }[];
  readonly removedRelationships: readonly { readonly id: string; readonly label: string }[];
  readonly visualOnlyChanges: readonly { readonly nodeId: string; readonly componentId: string }[];
  readonly hasSemanticChanges: boolean;
  readonly hasVisualChanges: boolean;
  readonly summaryText: string;
}

export interface DocumentationPageDto {
  readonly id: string;
  readonly projectId: string;
  readonly slug: string;
  readonly title: string;
  readonly pageType: 'Page' | 'Module' | 'Entity' | 'Integration' | 'Note';
  readonly bodyMarkdown: string;
  readonly tags: readonly string[];
  readonly relatedComponentIds: readonly string[];
  readonly relatedDiagramIds: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface AdrDto {
  readonly id: string;
  readonly projectId: string;
  readonly adrKey: string;
  readonly title: string;
  readonly status: 'Proposed' | 'Accepted' | 'Deprecated' | 'Superseded' | 'Rejected';
  readonly contextMd: string;
  readonly decisionMd: string;
  readonly alternativesMd: string;
  readonly consequencesMd: string;
  readonly decisionDate: string;
  readonly relatedComponentIds: readonly string[];
  readonly relatedDiagramIds: readonly string[];
  readonly supersededById: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface GlossaryTermDto {
  readonly id: string;
  readonly projectId: string;
  readonly term: string;
  readonly definition: string;
  readonly boundedContext: string;
  readonly synonyms: readonly string[];
  readonly examples: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface GovernanceRuleDto {
  readonly id: string;
  readonly projectId: string;
  readonly ruleKey: string;
  readonly name: string;
  readonly description: string;
  readonly ruleType: string;
  readonly severity: 'error' | 'warning' | 'info';
  readonly enabled: boolean;
  readonly config: Readonly<Record<string, unknown>>;
  readonly exceptions: readonly string[];
}

export interface GovernanceFindingDto {
  readonly id: string;
  readonly ruleKey: string;
  readonly ruleName: string;
  readonly severity: 'error' | 'warning' | 'info';
  readonly message: string;
  readonly scope: 'model' | 'database' | 'diagram';
  readonly componentIds: readonly string[];
  readonly relationshipIds: readonly string[];
  readonly diagramId?: string | undefined;
}

export interface GovernanceReportDto {
  readonly evaluatedAt: string;
  readonly rulesEvaluated: number;
  readonly errorCount: number;
  readonly warningCount: number;
  readonly infoCount: number;
  readonly note: string;
  readonly findings: readonly GovernanceFindingDto[];
}

export interface ImportPreviewDto {
  readonly frontmatter: Readonly<Record<string, string>>;
  readonly diagrams: readonly {
    readonly name: string;
    readonly kind: DiagramKind;
    readonly stage: DiagramStage;
    readonly components: readonly { readonly stableKey: string; readonly name: string; readonly componentType: string }[];
    readonly relationships: readonly { readonly sourceKey: string; readonly targetKey: string; readonly relationshipType: string; readonly label: string }[];
    readonly warnings: readonly { readonly line: number; readonly message: string; readonly rawText: string }[];
  }[];
  readonly warnings: readonly { readonly line: number; readonly message: string; readonly rawText: string }[];
  readonly documentationMarkdown: string;
}

export const DIAGRAM_KIND_LABELS: Record<DiagramKind, string> = {
  execution: 'Execution Flow',
  dependency: 'Dependency Graph',
  uml: 'UML Class',
  erd: 'Database ERD',
  sequence: 'Sequence',
  state: 'State Machine',
  clean: 'Clean Architecture',
  hexagonal: 'Hexagonal',
  ddd: 'DDD Context Map',
  c4: 'C4 Model',
  free: 'Free Diagram',
};
