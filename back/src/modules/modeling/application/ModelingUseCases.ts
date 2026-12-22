import type { IClock, IIdGenerator, ITransactionContext, IUnitOfWork } from '../../../shared/application/ports';
import { ConcurrencyError, NotFoundError } from '../../../shared/domain/errors';
import {
  IdentifierGuard,
  type DiagramKind,
  type DiagramStage,
  type VisibilityModifier,
} from '../../../shared/domain/types';
import {
  ArchitectureComponent,
  Diagram,
  type ArchitectureComponentProps,
  type ComponentAttributeProps,
  type ComponentMethodProps,
  type ComponentRelationshipProps,
  type DatabaseColumnProps,
  type DatabaseConstraintProps,
  type DatabaseTableProps,
  type DiagramDetailDto,
  type DiagramEdgeProps,
  type DiagramNodeProps,
  type DiagramProps,
} from '../domain/entities';
import { SqlDdlExporter, type SqlDialect } from '../domain/SqlDdlExporter';

/**
 * Persistence boundary for the Modeling bounded context.
 */
export interface IModelingRepository {
  listDiagrams(projectId: string, filter?: { readonly folderId?: string | undefined; readonly kind?: string | undefined; readonly search?: string | undefined }): Promise<Diagram[]>;
  findDiagramById(id: string, tx?: ITransactionContext): Promise<Diagram | null>;
  saveDiagram(diagram: Diagram, tx?: ITransactionContext): Promise<void>;
  removeDiagram(id: string, tx?: ITransactionContext): Promise<void>;
  getDiagramNodes(diagramId: string, tx?: ITransactionContext): Promise<DiagramNodeProps[]>;
  getDiagramEdges(diagramId: string, tx?: ITransactionContext): Promise<DiagramEdgeProps[]>;
  replaceDiagramGraph(diagramId: string, nodes: readonly DiagramNodeProps[], edges: readonly DiagramEdgeProps[], tx?: ITransactionContext): Promise<void>;

  listComponents(projectId: string, search?: string): Promise<ArchitectureComponent[]>;
  findComponentById(id: string, tx?: ITransactionContext): Promise<ArchitectureComponent | null>;
  findComponentByStableKey(projectId: string, stableKey: string, tx?: ITransactionContext): Promise<ArchitectureComponent | null>;
  saveComponent(component: ArchitectureComponent, tx?: ITransactionContext): Promise<void>;
  removeComponent(id: string, tx?: ITransactionContext): Promise<void>;
  getDiagramUsageForComponent(componentId: string): Promise<Array<{ readonly id: string; readonly name: string }>>;

  listRelationships(projectId: string): Promise<ComponentRelationshipProps[]>;
  findRelationshipById(id: string, tx?: ITransactionContext): Promise<ComponentRelationshipProps | null>;
  saveRelationship(rel: ComponentRelationshipProps, tx?: ITransactionContext): Promise<void>;
  removeRelationship(id: string, tx?: ITransactionContext): Promise<void>;

  listDatabaseTables(projectId: string): Promise<DatabaseTableProps[]>;
  findDatabaseTableById(id: string, tx?: ITransactionContext): Promise<DatabaseTableProps | null>;
  saveDatabaseTable(table: DatabaseTableProps, tx?: ITransactionContext): Promise<void>;
  removeDatabaseTable(id: string, tx?: ITransactionContext): Promise<void>;
}

/**
 * Input DTO for creating or updating a diagram's visual graph state.
 */
export interface SaveDiagramGraphInput {
  readonly expectedRevision?: number | undefined;
  readonly name?: string | undefined;
  readonly folderId?: string | null | undefined;
  readonly kind?: DiagramKind | undefined;
  readonly stage?: DiagramStage | undefined;
  readonly notes?: string | undefined;
  readonly metadata?: Readonly<Record<string, unknown>> | undefined;
  readonly nodes: readonly Omit<DiagramNodeProps, 'diagramId'>[];
  readonly edges: readonly Omit<DiagramEdgeProps, 'diagramId'>[];
}

/**
 * Application service for diagrams, semantic components, relationships, and ERD database tables.
 */
export class ModelingUseCases {
  public constructor(
    private readonly repo: IModelingRepository,
    private readonly unitOfWork: IUnitOfWork,
    private readonly clock: IClock,
    private readonly ids: IIdGenerator,
  ) {}

  /**
   * Lists diagrams belonging to a project with optional filters.
   */
  public async listDiagrams(
    projectId: string,
    filter?: { readonly folderId?: string | undefined; readonly kind?: string | undefined; readonly search?: string | undefined },
  ): Promise<DiagramProps[]> {
    const items = await this.repo.listDiagrams(projectId, filter);
    return items.map((d) => d.toProps());
  }

  /**
   * Returns a diagram along with its visual nodes/edges and referenced semantic components/relationships.
   */
  public async getDiagramDetail(diagramId: string): Promise<DiagramDetailDto> {
    const diagram = await this.repo.findDiagramById(diagramId);
    if (!diagram) {
      throw new NotFoundError('Diagram', diagramId);
    }
    const dProps = diagram.toProps();
    const [nodes, edges, allComponents, allRelationships] = await Promise.all([
      this.repo.getDiagramNodes(diagramId),
      this.repo.getDiagramEdges(diagramId),
      this.repo.listComponents(dProps.projectId),
      this.repo.listRelationships(dProps.projectId),
    ]);
    const compIds = new Set(nodes.map((n) => n.componentId));
    const relIds = new Set(edges.map((e) => e.relationshipId));
    return {
      diagram: dProps,
      nodes,
      edges,
      components: allComponents
        .map((c) => c.toProps())
        .filter((c) => compIds.has(c.id)),
      relationships: allRelationships.filter((r) => relIds.has(r.id)),
    };
  }

  /**
   * Creates a new diagram.
   */
  public async createDiagram(
    projectId: string,
    input: {
      readonly name: string;
      readonly kind?: DiagramKind | undefined;
      readonly stage?: DiagramStage | undefined;
      readonly folderId?: string | null | undefined;
      readonly notes?: string | undefined;
      readonly metadata?: Readonly<Record<string, unknown>> | undefined;
    },
  ): Promise<DiagramProps> {
    const now = this.clock.nowIso();
    const diagram = Diagram.create({
      id: this.ids.nextId(),
      projectId,
      folderId: input.folderId ?? null,
      name: input.name,
      kind: input.kind ?? 'execution',
      stage: input.stage ?? 'AS-IS',
      notes: input.notes ?? '',
      metadata: input.metadata ?? {},
      revision: 1,
      createdAt: now,
      updatedAt: now,
    });
    await this.repo.saveDiagram(diagram);
    return diagram.toProps();
  }

  /**
   * Duplicates a diagram while reusing the same underlying semantic components (or setting a new stage such as TO-BE).
   */
  public async duplicateDiagram(
    diagramId: string,
    input?: { readonly name?: string | undefined; readonly stage?: DiagramStage | undefined },
  ): Promise<DiagramDetailDto> {
    const createdId = await this.unitOfWork.runInTransaction(async (tx) => {
      const source = await this.repo.findDiagramById(diagramId, tx);
      if (!source) {
        throw new NotFoundError('Diagram', diagramId);
      }
      const sp = source.toProps();
      const now = this.clock.nowIso();
      const newDiagramId = this.ids.nextId();
      const copy = Diagram.create({
        id: newDiagramId,
        projectId: sp.projectId,
        folderId: sp.folderId,
        name: input?.name?.trim() || `${sp.name} (Copy)`,
        kind: sp.kind,
        stage: input?.stage ?? 'TO-BE',
        notes: sp.notes,
        metadata: { ...sp.metadata },
        revision: 1,
        createdAt: now,
        updatedAt: now,
      });
      await this.repo.saveDiagram(copy, tx);

      const srcNodes = await this.repo.getDiagramNodes(diagramId, tx);
      const srcEdges = await this.repo.getDiagramEdges(diagramId, tx);
      const nodeIdMap = new Map<string, string>();
      for (const n of srcNodes) {
        nodeIdMap.set(n.id, this.ids.nextId());
      }
      const newNodes: DiagramNodeProps[] = srcNodes.map((n) => ({
        ...n,
        id: nodeIdMap.get(n.id) ?? this.ids.nextId(),
        diagramId: newDiagramId,
        parentNodeId: n.parentNodeId ? (nodeIdMap.get(n.parentNodeId) ?? null) : null,
      }));
      const newEdges: DiagramEdgeProps[] = srcEdges
        .map((e) => {
          const sourceNodeId = nodeIdMap.get(e.sourceNodeId);
          const targetNodeId = nodeIdMap.get(e.targetNodeId);
          if (!sourceNodeId || !targetNodeId) {
            return null;
          }
          return {
            ...e,
            id: this.ids.nextId(),
            diagramId: newDiagramId,
            sourceNodeId,
            targetNodeId,
          };
        })
        .filter((e): e is DiagramEdgeProps => e !== null);

      await this.repo.replaceDiagramGraph(newDiagramId, newNodes, newEdges, tx);
      return newDiagramId;
    });

    return this.getDiagramDetail(createdId);
  }

  /**
   * Saves diagram metadata and visual graph nodes/edges transactionally with optimistic concurrency.
   */
  public async saveDiagramGraph(
    diagramId: string,
    input: SaveDiagramGraphInput,
  ): Promise<DiagramDetailDto> {
    await this.unitOfWork.runInTransaction(async (tx) => {
      const existing = await this.repo.findDiagramById(diagramId, tx);
      if (!existing) {
        throw new NotFoundError('Diagram', diagramId);
      }
      const current = existing.toProps();
      if (input.expectedRevision !== undefined && current.revision !== input.expectedRevision) {
        throw new ConcurrencyError('Diagram', diagramId, input.expectedRevision, current.revision);
      }
      const nodes: DiagramNodeProps[] = input.nodes.map((n) => ({
        ...n,
        diagramId,
      }));
      const edges: DiagramEdgeProps[] = input.edges.map((e) => ({
        ...e,
        diagramId,
      }));
      Diagram.validateVisualGraph(nodes, edges);

      const updated = Diagram.create({
        ...current,
        name: input.name ?? current.name,
        folderId: input.folderId !== undefined ? input.folderId : current.folderId,
        kind: input.kind ?? current.kind,
        stage: input.stage ?? current.stage,
        notes: input.notes ?? current.notes,
        metadata: input.metadata ?? current.metadata,
        revision: current.revision + 1,
        updatedAt: this.clock.nowIso(),
      });
      await this.repo.saveDiagram(updated, tx);
      await this.repo.replaceDiagramGraph(diagramId, nodes, edges, tx);
    });

    return this.getDiagramDetail(diagramId);
  }

  /**
   * Deletes a diagram (semantic components remain reusable in other diagrams).
   */
  public async deleteDiagram(diagramId: string): Promise<void> {
    const existing = await this.repo.findDiagramById(diagramId);
    if (!existing) {
      throw new NotFoundError('Diagram', diagramId);
    }
    await this.repo.removeDiagram(diagramId);
  }

  /**
   * Lists all semantic components in a project.
   */
  public async listComponents(
    projectId: string,
    search?: string,
  ): Promise<ArchitectureComponentProps[]> {
    const items = await this.repo.listComponents(projectId, search);
    return items.map((c) => c.toProps());
  }

  /**
   * Creates a new reusable semantic component.
   */
  public async createComponent(
    projectId: string,
    input: {
      readonly stableKey?: string | undefined;
      readonly name: string;
      readonly componentType: string;
      readonly layer?: string | undefined;
      readonly moduleName?: string | undefined;
      readonly stereotype?: string | undefined;
      readonly description?: string | undefined;
      readonly sourcePath?: string | undefined;
      readonly sourceSymbol?: string | undefined;
      readonly tags?: readonly string[] | undefined;
      readonly properties?: Readonly<Record<string, unknown>> | undefined;
      readonly attributes?: readonly Omit<ComponentAttributeProps, 'id' | 'componentId'>[] | undefined;
      readonly methods?: readonly Omit<ComponentMethodProps, 'id' | 'componentId'>[] | undefined;
    },
  ): Promise<ArchitectureComponentProps> {
    const now = this.clock.nowIso();
    const id = this.ids.nextId();
    const baseKey = IdentifierGuard.toSafeSlug(input.stableKey ?? input.name);
    let finalKey = baseKey;
    const conflict = await this.repo.findComponentByStableKey(projectId, finalKey);
    if (conflict) {
      finalKey = `${baseKey}-${id.slice(0, 6)}`;
    }

    const comp = ArchitectureComponent.create({
      id,
      projectId,
      stableKey: finalKey,
      name: input.name,
      componentType: input.componentType,
      layer: input.layer ?? '',
      moduleName: input.moduleName ?? '',
      stereotype: input.stereotype ?? '',
      description: input.description ?? '',
      sourcePath: input.sourcePath ?? '',
      sourceSymbol: input.sourceSymbol ?? '',
      tags: input.tags ?? [],
      properties: input.properties ?? {},
      attributes: (input.attributes ?? []).map((a, idx) => ({
        ...a,
        id: this.ids.nextId(),
        componentId: id,
        visibility: (a.visibility || 'public') as VisibilityModifier,
        sortOrder: a.sortOrder ?? idx,
      })),
      methods: (input.methods ?? []).map((m, idx) => ({
        ...m,
        id: this.ids.nextId(),
        componentId: id,
        visibility: (m.visibility || 'public') as VisibilityModifier,
        sortOrder: m.sortOrder ?? idx,
      })),
      createdAt: now,
      updatedAt: now,
    });
    await this.repo.saveComponent(comp);
    return comp.toProps();
  }

  /**
   * Updates a semantic component; changes automatically reflect across all active diagrams referencing it.
   */
  public async updateComponent(
    componentId: string,
    patch: {
      readonly name?: string | undefined;
      readonly componentType?: string | undefined;
      readonly layer?: string | undefined;
      readonly moduleName?: string | undefined;
      readonly stereotype?: string | undefined;
      readonly description?: string | undefined;
      readonly sourcePath?: string | undefined;
      readonly sourceSymbol?: string | undefined;
      readonly tags?: readonly string[] | undefined;
      readonly properties?: Readonly<Record<string, unknown>> | undefined;
      readonly attributes?: readonly (Omit<ComponentAttributeProps, 'id' | 'componentId'> & { readonly id?: string | undefined })[] | undefined;
      readonly methods?: readonly (Omit<ComponentMethodProps, 'id' | 'componentId'> & { readonly id?: string | undefined })[] | undefined;
    },
  ): Promise<ArchitectureComponentProps> {
    const existing = await this.repo.findComponentById(componentId);
    if (!existing) {
      throw new NotFoundError('ArchitectureComponent', componentId);
    }
    const cur = existing.toProps();
    const updated = ArchitectureComponent.create({
      ...cur,
      name: patch.name ?? cur.name,
      componentType: patch.componentType ?? cur.componentType,
      layer: patch.layer ?? cur.layer,
      moduleName: patch.moduleName ?? cur.moduleName,
      stereotype: patch.stereotype ?? cur.stereotype,
      description: patch.description ?? cur.description,
      sourcePath: patch.sourcePath ?? cur.sourcePath,
      sourceSymbol: patch.sourceSymbol ?? cur.sourceSymbol,
      tags: patch.tags ?? cur.tags,
      properties: patch.properties ?? cur.properties,
      attributes: patch.attributes
        ? patch.attributes.map((a, idx) => ({
            ...a,
            id: a.id && a.id.length > 0 ? a.id : this.ids.nextId(),
            componentId,
            sortOrder: a.sortOrder ?? idx,
          }))
        : cur.attributes,
      methods: patch.methods
        ? patch.methods.map((m, idx) => ({
            ...m,
            id: m.id && m.id.length > 0 ? m.id : this.ids.nextId(),
            componentId,
            sortOrder: m.sortOrder ?? idx,
          }))
        : cur.methods,
      updatedAt: this.clock.nowIso(),
    });
    await this.repo.saveComponent(updated);
    return updated.toProps();
  }

  /**
   * Returns diagrams where a component is visually placed.
   */
  public async getComponentUsage(componentId: string): Promise<Array<{ readonly id: string; readonly name: string }>> {
    return this.repo.getDiagramUsageForComponent(componentId);
  }

  /**
   * Deletes a semantic component and its visual node placements.
   */
  public async deleteComponent(componentId: string): Promise<void> {
    const existing = await this.repo.findComponentById(componentId);
    if (!existing) {
      throw new NotFoundError('ArchitectureComponent', componentId);
    }
    await this.repo.removeComponent(componentId);
  }

  /**
   * Lists semantic relationships in a project.
   */
  public async listRelationships(projectId: string): Promise<ComponentRelationshipProps[]> {
    return this.repo.listRelationships(projectId);
  }

  /**
   * Creates a semantic relationship between two components.
   */
  public async createRelationship(
    projectId: string,
    input: {
      readonly sourceComponentId: string;
      readonly targetComponentId: string;
      readonly relationshipType: string;
      readonly label?: string | undefined;
      readonly description?: string | undefined;
      readonly multiplicitySource?: string | undefined;
      readonly multiplicityTarget?: string | undefined;
      readonly properties?: Readonly<Record<string, unknown>> | undefined;
    },
  ): Promise<ComponentRelationshipProps> {
    const now = this.clock.nowIso();
    const rel: ComponentRelationshipProps = {
      id: this.ids.nextId(),
      projectId,
      sourceComponentId: input.sourceComponentId,
      targetComponentId: input.targetComponentId,
      relationshipType: input.relationshipType,
      label: input.label ?? '',
      description: input.description ?? '',
      multiplicitySource: input.multiplicitySource ?? '',
      multiplicityTarget: input.multiplicityTarget ?? '',
      properties: input.properties ?? {},
      createdAt: now,
      updatedAt: now,
    };
    await this.repo.saveRelationship(rel);
    return rel;
  }

  /**
   * Updates an existing semantic relationship.
   */
  public async updateRelationship(
    relationshipId: string,
    patch: {
      readonly relationshipType?: string | undefined;
      readonly label?: string | undefined;
      readonly description?: string | undefined;
      readonly multiplicitySource?: string | undefined;
      readonly multiplicityTarget?: string | undefined;
      readonly properties?: Readonly<Record<string, unknown>> | undefined;
    },
  ): Promise<ComponentRelationshipProps> {
    const existing = await this.repo.findRelationshipById(relationshipId);
    if (!existing) {
      throw new NotFoundError('ComponentRelationship', relationshipId);
    }
    const updated: ComponentRelationshipProps = {
      ...existing,
      relationshipType: patch.relationshipType ?? existing.relationshipType,
      label: patch.label ?? existing.label,
      description: patch.description ?? existing.description,
      multiplicitySource: patch.multiplicitySource ?? existing.multiplicitySource,
      multiplicityTarget: patch.multiplicityTarget ?? existing.multiplicityTarget,
      properties: patch.properties ?? existing.properties,
      updatedAt: this.clock.nowIso(),
    };
    await this.repo.saveRelationship(updated);
    return updated;
  }

  /**
   * Deletes a semantic relationship.
   */
  public async deleteRelationship(relationshipId: string): Promise<void> {
    await this.repo.removeRelationship(relationshipId);
  }

  /**
   * Lists database tables defined for a project.
   */
  public async listDatabaseTables(projectId: string): Promise<DatabaseTableProps[]> {
    return this.repo.listDatabaseTables(projectId);
  }

  /**
   * Creates a database table with columns and constraints.
   */
  public async createDatabaseTable(
    projectId: string,
    input: {
      readonly componentId?: string | null | undefined;
      readonly schemaName?: string | undefined;
      readonly tableName: string;
      readonly description?: string | undefined;
      readonly columns?: readonly Omit<DatabaseColumnProps, 'id' | 'tableId'>[] | undefined;
      readonly constraints?: readonly Omit<DatabaseConstraintProps, 'id' | 'tableId'>[] | undefined;
    },
  ): Promise<DatabaseTableProps> {
    const now = this.clock.nowIso();
    const id = this.ids.nextId();
    const table: DatabaseTableProps = {
      id,
      projectId,
      componentId: input.componentId ?? null,
      schemaName: input.schemaName?.trim() || 'public',
      tableName: input.tableName.trim(),
      description: input.description ?? '',
      columns: (input.columns ?? []).map((col, idx) => ({
        ...col,
        id: this.ids.nextId(),
        tableId: id,
        sortOrder: col.sortOrder ?? idx,
      })),
      constraints: (input.constraints ?? []).map((c) => ({
        ...c,
        id: this.ids.nextId(),
        tableId: id,
      })),
      createdAt: now,
      updatedAt: now,
    };
    await this.repo.saveDatabaseTable(table);
    return table;
  }

  /**
   * Updates a database table along with its columns and constraints.
   */
  public async updateDatabaseTable(
    tableId: string,
    patch: {
      readonly schemaName?: string | undefined;
      readonly tableName?: string | undefined;
      readonly description?: string | undefined;
      readonly columns?: readonly (Omit<DatabaseColumnProps, 'id' | 'tableId'> & { readonly id?: string | undefined })[] | undefined;
      readonly constraints?: readonly (Omit<DatabaseConstraintProps, 'id' | 'tableId'> & { readonly id?: string | undefined })[] | undefined;
    },
  ): Promise<DatabaseTableProps> {
    const existing = await this.repo.findDatabaseTableById(tableId);
    if (!existing) {
      throw new NotFoundError('DatabaseTable', tableId);
    }
    const updated: DatabaseTableProps = {
      ...existing,
      schemaName: patch.schemaName ?? existing.schemaName,
      tableName: patch.tableName ?? existing.tableName,
      description: patch.description ?? existing.description,
      columns: patch.columns
        ? patch.columns.map((c, idx) => ({
            ...c,
            id: c.id && c.id.length > 0 ? c.id : this.ids.nextId(),
            tableId,
            sortOrder: c.sortOrder ?? idx,
          }))
        : existing.columns,
      constraints: patch.constraints
        ? patch.constraints.map((c) => ({
            ...c,
            id: c.id && c.id.length > 0 ? c.id : this.ids.nextId(),
            tableId,
          }))
        : existing.constraints,
      updatedAt: this.clock.nowIso(),
    };
    await this.repo.saveDatabaseTable(updated);
    return updated;
  }

  /**
   * Deletes a database table.
   */
  public async deleteDatabaseTable(tableId: string): Promise<void> {
    await this.repo.removeDatabaseTable(tableId);
  }

  /**
   * Exports SQL DDL for a project's database tables.
   */
  public async exportSqlDdl(projectId: string, dialect: SqlDialect): Promise<string> {
    const tables = await this.repo.listDatabaseTables(projectId);
    return SqlDdlExporter.export(tables, dialect);
  }
}
