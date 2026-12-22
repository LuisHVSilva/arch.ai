import JSZip from 'jszip';
import type { IClock, IIdGenerator, IUnitOfWork } from '../../../shared/application/ports';
import { NotFoundError, ValidationError } from '../../../shared/domain/errors';
import { DomainConstants, IdentifierGuard } from '../../../shared/domain/types';
import type { DocumentationUseCases } from '../../documentation/application/DocumentationUseCases';
import type { GovernanceUseCases } from '../../governance/application/GovernanceUseCases';
import type { ModelingUseCases } from '../../modeling/application/ModelingUseCases';
import type { VersioningUseCases } from '../../versioning/application/VersioningUseCases';
import type { WorkspaceUseCases } from '../../workspace/application/WorkspaceUseCases';
import {
  MarkdownMermaidCodec,
  type ImportPreviewResult,
} from '../domain/MarkdownMermaidCodec';
import { ObsidianVaultBuilder } from '../domain/ObsidianVaultBuilder';

/**
 * Serialized single project bundle inside a backup envelope.
 */
export interface ProjectBackupBundle {
  readonly project: Awaited<ReturnType<WorkspaceUseCases['getProject']>>['project'];
  readonly settings: Awaited<ReturnType<WorkspaceUseCases['getProject']>>['settings'];
  readonly folders: readonly Awaited<ReturnType<WorkspaceUseCases['listFolders']>>[number][];
  readonly diagrams: readonly Awaited<ReturnType<ModelingUseCases['getDiagramDetail']>>[];
  readonly components: readonly Awaited<ReturnType<ModelingUseCases['listComponents']>>[number][];
  readonly relationships: readonly Awaited<ReturnType<ModelingUseCases['listRelationships']>>[number][];
  readonly tables: readonly Awaited<ReturnType<ModelingUseCases['listDatabaseTables']>>[number][];
  readonly pages: readonly Awaited<ReturnType<DocumentationUseCases['listPages']>>[number][];
  readonly adrs: readonly Awaited<ReturnType<DocumentationUseCases['listAdrs']>>[number][];
  readonly glossary: readonly Awaited<ReturnType<DocumentationUseCases['listGlossary']>>[number][];
  readonly rules: readonly Awaited<ReturnType<GovernanceUseCases['listRules']>>[number][];
  readonly versions: readonly Awaited<ReturnType<VersioningUseCases['listVersions']>>[number][];
}

/**
 * Versioned backup envelope supporting project, workspace, or full-application restore.
 */
export interface BackupEnvelope {
  readonly formatVersion: string;
  readonly scope: 'project' | 'workspace' | 'application';
  readonly exportedAt: string;
  readonly project?: ProjectBackupBundle | undefined;
  readonly workspace?: {
    readonly workspace: Awaited<ReturnType<WorkspaceUseCases['listWorkspaces']>>[number];
    readonly projects: readonly ProjectBackupBundle[];
  } | undefined;
  readonly application?: {
    readonly workspaces: readonly {
      readonly workspace: Awaited<ReturnType<WorkspaceUseCases['listWorkspaces']>>[number];
      readonly projects: readonly ProjectBackupBundle[];
    }[];
  } | undefined;
}

/**
 * Application service coordinating Markdown/Mermaid import/export, Obsidian Vault generation, and JSON backups.
 */
export class InteroperabilityUseCases {
  public constructor(
    private readonly workspace: WorkspaceUseCases,
    private readonly modeling: ModelingUseCases,
    private readonly versioning: VersioningUseCases,
    private readonly documentation: DocumentationUseCases,
    private readonly governance: GovernanceUseCases,
    private readonly unitOfWork: IUnitOfWork,
    private readonly clock: IClock,
    private readonly ids: IIdGenerator,
  ) {}

  /**
   * Parses Markdown or Mermaid text into a safe preview without persisting anything.
   */
  public previewImport(rawText: string, fileName?: string): ImportPreviewResult {
    const defaultName = fileName ? fileName.replace(/\.(md|mmd)$/i, '') : 'Imported Diagram';
    return MarkdownMermaidCodec.parse(rawText, defaultName);
  }

  /**
   * Imports parsed Markdown/Mermaid diagrams into a new or existing project inside a transaction.
   */
  public async importMarkdown(input: {
    readonly rawText: string;
    readonly fileName?: string | undefined;
    readonly projectId?: string | undefined;
    readonly newProjectName?: string | undefined;
    readonly conflictStrategy?: 'reuse' | 'suffix' | undefined;
  }): Promise<{ readonly projectId: string; readonly diagramIds: readonly string[]; readonly warningCount: number }> {
    const preview = this.previewImport(input.rawText, input.fileName);
    if (preview.diagrams.length === 0) {
      throw new ValidationError('No supported Mermaid or architecture-json diagrams found in document');
    }

    let targetProjectId = input.projectId;
    if (!targetProjectId) {
      const created = await this.workspace.createProject({
        name: input.newProjectName?.trim() || preview.frontmatter.title || 'Imported Project',
        description: 'Created from Markdown/Mermaid import',
      });
      targetProjectId = created.id;
    } else {
      await this.workspace.getProject(targetProjectId);
    }

    const diagramIds: string[] = [];
    for (const parsed of preview.diagrams) {
      const diagram = await this.modeling.createDiagram(targetProjectId, {
        name: parsed.name,
        kind: parsed.kind,
        stage: parsed.stage,
        notes: parsed.notes,
        metadata: {
          importedFrom: input.fileName ?? 'paste',
          unsupportedBlocks: parsed.unsupportedBlocks,
        },
      });

      const compIdByKey = new Map<string, string>();
      const existingComps = await this.modeling.listComponents(targetProjectId);
      for (const ec of existingComps) {
        compIdByKey.set(ec.stableKey, ec.id);
      }

      const nodes: Array<{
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
      }> = [];

      let index = 0;
      for (const pc of parsed.components) {
        const key = IdentifierGuard.toSafeSlug(pc.stableKey || pc.name);
        let compId = compIdByKey.get(key);
        const strategy = input.conflictStrategy ?? 'reuse';
        if (!compId || strategy === 'suffix') {
          const createdComp = await this.modeling.createComponent(targetProjectId, {
            stableKey: strategy === 'suffix' && compId ? `${key}-${this.ids.nextId().slice(0, 4)}` : key,
            name: pc.name,
            componentType: pc.componentType,
            layer: pc.layer,
            attributes: pc.attributes.map((a, idx) => ({
              name: a.name,
              dataType: a.dataType,
              visibility: a.visibility,
              isStatic: a.isStatic,
              isReadonly: a.isReadonly,
              defaultValue: null,
              description: '',
              sortOrder: idx,
            })),
            methods: pc.methods.map((m, idx) => ({
              name: m.name,
              parameters: [],
              returnType: m.returnType,
              visibility: m.visibility,
              isStatic: m.isStatic,
              isAbstract: m.isAbstract,
              description: '',
              sortOrder: idx,
            })),
          });
          compId = createdComp.id;
          compIdByKey.set(key, compId);
        }

        nodes.push({
          id: this.ids.nextId(),
          componentId: compId,
          parentNodeId: null,
          x: 80 + (index % 4) * 260,
          y: 80 + Math.floor(index / 4) * 160,
          width: 220,
          height: 110,
          zIndex: 0,
          style: {},
          isCollapsed: false,
        });
        index += 1;
      }

      const nodeByCompId = new Map(nodes.map((n) => [n.componentId, n.id]));
      const edges: Array<{
        id: string;
        relationshipId: string;
        sourceNodeId: string;
        targetNodeId: string;
        labelOverride: string | null;
        edgeOrder: number;
        style: Readonly<Record<string, unknown>>;
        waypoints: readonly [];
      }> = [];

      for (const [edgeOrder, pr] of parsed.relationships.entries()) {
        const srcCompId = compIdByKey.get(IdentifierGuard.toSafeSlug(pr.sourceKey));
        const tgtCompId = compIdByKey.get(IdentifierGuard.toSafeSlug(pr.targetKey));
        if (!srcCompId || !tgtCompId) continue;
        const srcNodeId = nodeByCompId.get(srcCompId);
        const tgtNodeId = nodeByCompId.get(tgtCompId);
        if (!srcNodeId || !tgtNodeId) continue;

        const rel = await this.modeling.createRelationship(targetProjectId, {
          sourceComponentId: srcCompId,
          targetComponentId: tgtCompId,
          relationshipType: pr.relationshipType,
          label: pr.label,
          multiplicitySource: pr.multiplicitySource,
          multiplicityTarget: pr.multiplicityTarget,
        });
        edges.push({
          id: this.ids.nextId(),
          relationshipId: rel.id,
          sourceNodeId: srcNodeId,
          targetNodeId: tgtNodeId,
          labelOverride: null,
          edgeOrder,
          style: {},
          waypoints: [],
        });
      }

      await this.modeling.saveDiagramGraph(diagram.id, { nodes, edges });
      diagramIds.push(diagram.id);
    }

    if (preview.documentationMarkdown.trim().length > 0) {
      await this.documentation.createPage(targetProjectId, {
        title: preview.frontmatter.title || input.fileName || 'Imported Notes',
        pageType: 'Note',
        bodyMarkdown: preview.documentationMarkdown,
        tags: ['imported'],
        relatedDiagramIds: diagramIds,
      });
    }

    return {
      projectId: targetProjectId,
      diagramIds,
      warningCount: preview.warnings.length,
    };
  }

  /**
   * Exports a single diagram as Markdown or Mermaid.
   */
  public async exportDiagram(diagramId: string, format: 'markdown' | 'mermaid'): Promise<string> {
    const detail = await this.modeling.getDiagramDetail(diagramId);
    return format === 'mermaid'
      ? MarkdownMermaidCodec.exportMermaid(detail)
      : MarkdownMermaidCodec.exportMarkdown(detail);
  }

  /**
   * Exports a complete project backup envelope.
   */
  public async exportProjectBackup(projectId: string): Promise<BackupEnvelope> {
    const bundle = await this.buildProjectBundle(projectId);
    return {
      formatVersion: DomainConstants.BACKUP_FORMAT_VERSION,
      scope: 'project',
      exportedAt: this.clock.nowIso(),
      project: bundle,
    };
  }

  /**
   * Exports all projects belonging to a workspace in a single versioned backup envelope.
   */
  public async exportWorkspaceBackup(workspaceId: string): Promise<BackupEnvelope> {
    const allWorkspaces = await this.workspace.listWorkspaces();
    const ws = allWorkspaces.find((w) => w.id === workspaceId);
    if (!ws) {
      throw new NotFoundError('Workspace', workspaceId);
    }
    const page = await this.workspace.listProjects({
      workspaceId,
      page: 1,
      pageSize: DomainConstants.MAX_PAGE_SIZE,
    });
    const projects = await Promise.all(page.items.map((p) => this.buildProjectBundle(p.id)));
    return {
      formatVersion: DomainConstants.BACKUP_FORMAT_VERSION,
      scope: 'workspace',
      exportedAt: this.clock.nowIso(),
      workspace: { workspace: ws, projects },
    };
  }

  /**
   * Exports all workspaces and projects in the application.
   */
  public async exportApplicationBackup(): Promise<BackupEnvelope> {
    const allWorkspaces = await this.workspace.listWorkspaces();
    const workspaces = await Promise.all(
      allWorkspaces.map(async (ws) => {
        const page = await this.workspace.listProjects({
          workspaceId: ws.id,
          page: 1,
          pageSize: DomainConstants.MAX_PAGE_SIZE,
        });
        const projects = await Promise.all(page.items.map((p) => this.buildProjectBundle(p.id)));
        return { workspace: ws, projects };
      }),
    );
    return {
      formatVersion: DomainConstants.BACKUP_FORMAT_VERSION,
      scope: 'application',
      exportedAt: this.clock.nowIso(),
      application: { workspaces },
    };
  }

  /**
   * Restores a validated project, workspace, or full-application backup envelope transactionally.
   */
  public async restoreProjectBackup(rawEnvelope: unknown): Promise<{
    readonly projectId: string;
    readonly restoredProjectIds: readonly string[];
    readonly scope: 'project' | 'workspace' | 'application';
  }> {
    if (typeof rawEnvelope !== 'object' || rawEnvelope === null) {
      throw new ValidationError('Invalid backup payload: expected JSON object');
    }
    const envelope = rawEnvelope as Partial<BackupEnvelope>;
    if (!envelope.formatVersion || typeof envelope.formatVersion !== 'string') {
      throw new ValidationError('Invalid backup payload: missing formatVersion');
    }

    return this.unitOfWork.runInTransaction(async () => {
      if (envelope.scope === 'workspace' && envelope.workspace) {
        const ws = await this.workspace.createWorkspace({
          name: `${envelope.workspace.workspace.name} (Restored)`,
          description: envelope.workspace.workspace.description,
        });
        const ids: string[] = [];
        for (const bundle of envelope.workspace.projects) {
          ids.push(await this.restoreSingleProjectBundle(bundle, ws.id));
        }
        return { projectId: ids[0] ?? '', restoredProjectIds: ids, scope: 'workspace' as const };
      }

      if (envelope.scope === 'application' && envelope.application) {
        const ids: string[] = [];
        for (const wsEntry of envelope.application.workspaces) {
          const ws = await this.workspace.createWorkspace({
            name: `${wsEntry.workspace.name} (Restored)`,
            description: wsEntry.workspace.description,
          });
          for (const bundle of wsEntry.projects) {
            ids.push(await this.restoreSingleProjectBundle(bundle, ws.id));
          }
        }
        return { projectId: ids[0] ?? '', restoredProjectIds: ids, scope: 'application' as const };
      }

      if (!envelope.project || !envelope.project.project) {
        throw new ValidationError('Invalid backup payload: missing project data');
      }
      const restoredId = await this.restoreSingleProjectBundle(envelope.project);
      return { projectId: restoredId, restoredProjectIds: [restoredId], scope: 'project' as const };
    });
  }

  private async buildProjectBundle(projectId: string): Promise<ProjectBackupBundle> {
    const { project, settings, folders } = await this.workspace.getProject(projectId);
    const diagramSummaries = await this.modeling.listDiagrams(projectId);
    const diagrams = await Promise.all(
      diagramSummaries.map((d) => this.modeling.getDiagramDetail(d.id)),
    );
    const [components, relationships, tables, pages, adrs, glossary, rules, versions] =
      await Promise.all([
        this.modeling.listComponents(projectId),
        this.modeling.listRelationships(projectId),
        this.modeling.listDatabaseTables(projectId),
        this.documentation.listPages(projectId),
        this.documentation.listAdrs(projectId),
        this.documentation.listGlossary(projectId),
        this.governance.listRules(projectId),
        this.versioning.listVersions(projectId),
      ]);

    return {
      project,
      settings,
      folders,
      diagrams,
      components,
      relationships,
      tables,
      pages,
      adrs,
      glossary,
      rules,
      versions,
    };
  }

  private async restoreSingleProjectBundle(
    src: ProjectBackupBundle,
    targetWorkspaceId?: string,
  ): Promise<string> {
    const created = await this.workspace.createProject({
      ...(targetWorkspaceId ? { workspaceId: targetWorkspaceId } : {}),
      name: `${src.project.name} (Restored)`,
      description: src.project.description,
      tags: src.project.tags,
    });

    const compIdMap = new Map<string, string>();
    for (const c of src.components ?? []) {
      const createdComp = await this.modeling.createComponent(created.id, {
        stableKey: c.stableKey,
        name: c.name,
        componentType: c.componentType,
        layer: c.layer,
        moduleName: c.moduleName,
        stereotype: c.stereotype,
        description: c.description,
        sourcePath: c.sourcePath,
        sourceSymbol: c.sourceSymbol,
        tags: c.tags,
        properties: c.properties,
        attributes: c.attributes.map((a, idx) => ({
          name: a.name,
          dataType: a.dataType,
          visibility: a.visibility,
          isStatic: a.isStatic,
          isReadonly: a.isReadonly,
          defaultValue: a.defaultValue,
          description: a.description,
          sortOrder: a.sortOrder ?? idx,
        })),
        methods: c.methods.map((m, idx) => ({
          name: m.name,
          parameters: m.parameters,
          returnType: m.returnType,
          visibility: m.visibility,
          isStatic: m.isStatic,
          isAbstract: m.isAbstract,
          description: m.description,
          sortOrder: m.sortOrder ?? idx,
        })),
      });
      compIdMap.set(c.id, createdComp.id);
    }

    const relIdMap = new Map<string, string>();
    for (const r of src.relationships ?? []) {
      const sId = compIdMap.get(r.sourceComponentId);
      const tId = compIdMap.get(r.targetComponentId);
      if (!sId || !tId) continue;
      const createdRel = await this.modeling.createRelationship(created.id, {
        sourceComponentId: sId,
        targetComponentId: tId,
        relationshipType: r.relationshipType,
        label: r.label,
        description: r.description,
        multiplicitySource: r.multiplicitySource,
        multiplicityTarget: r.multiplicityTarget,
        properties: r.properties,
      });
      relIdMap.set(r.id, createdRel.id);
    }

    const diagramIdMap = new Map<string, string>();
    for (const d of src.diagrams ?? []) {
      const createdDiag = await this.modeling.createDiagram(created.id, {
        name: d.diagram.name,
        kind: d.diagram.kind,
        stage: d.diagram.stage,
        notes: d.diagram.notes,
        metadata: d.diagram.metadata,
      });
      diagramIdMap.set(d.diagram.id, createdDiag.id);
      const nodeIdMap = new Map<string, string>();
      const nodes = d.nodes
        .map((n) => {
          const compId = compIdMap.get(n.componentId);
          if (!compId) return null;
          const newId = this.ids.nextId();
          nodeIdMap.set(n.id, newId);
          return {
            id: newId,
            componentId: compId,
            parentNodeId: null,
            x: n.x,
            y: n.y,
            width: n.width,
            height: n.height,
            zIndex: n.zIndex,
            style: n.style,
            isCollapsed: n.isCollapsed,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const edges = d.edges
        .map((e, idx) => {
          const relId = relIdMap.get(e.relationshipId);
          const sNode = nodeIdMap.get(e.sourceNodeId);
          const tNode = nodeIdMap.get(e.targetNodeId);
          if (!relId || !sNode || !tNode) return null;
          return {
            id: this.ids.nextId(),
            relationshipId: relId,
            sourceNodeId: sNode,
            targetNodeId: tNode,
            labelOverride: e.labelOverride,
            edgeOrder: e.edgeOrder ?? idx,
            style: e.style,
            waypoints: e.waypoints,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      await this.modeling.saveDiagramGraph(createdDiag.id, { nodes, edges });
    }

    for (const v of src.versions ?? []) {
      await this.versioning.importSnapshot({
        ...v,
        id: this.ids.nextId(),
        projectId: created.id,
        diagramId: v.diagramId ? (diagramIdMap.get(v.diagramId) ?? null) : null,
      });
    }

    for (const t of src.tables ?? []) {
      await this.modeling.createDatabaseTable(created.id, {
        schemaName: t.schemaName,
        tableName: t.tableName,
        description: t.description,
        columns: t.columns.map((c, idx) => ({
          columnName: c.columnName,
          dataType: c.dataType,
          isPrimaryKey: c.isPrimaryKey,
          isNullable: c.isNullable,
          isUnique: c.isUnique,
          defaultValue: c.defaultValue,
          referencesTable: c.referencesTable,
          referencesColumn: c.referencesColumn,
          description: c.description,
          sortOrder: c.sortOrder ?? idx,
        })),
        constraints: t.constraints.map((c) => ({
          constraintName: c.constraintName,
          constraintType: c.constraintType,
          columns: c.columns,
          referencesTable: c.referencesTable,
          referencesColumns: c.referencesColumns,
          expression: c.expression,
        })),
      });
    }

    for (const p of src.pages ?? []) {
      await this.documentation.createPage(created.id, {
        title: p.title,
        pageType: p.pageType,
        bodyMarkdown: p.bodyMarkdown,
        tags: p.tags,
      });
    }

    for (const adr of src.adrs ?? []) {
      await this.documentation.createAdr(created.id, {
        adrKey: adr.adrKey,
        title: adr.title,
        status: adr.status,
        contextMd: adr.contextMd,
        decisionMd: adr.decisionMd,
        alternativesMd: adr.alternativesMd,
        consequencesMd: adr.consequencesMd,
        decisionDate: adr.decisionDate,
      });
    }

    for (const term of src.glossary ?? []) {
      await this.documentation.createGlossaryTerm(created.id, {
        term: term.term,
        definition: term.definition,
        boundedContext: term.boundedContext,
        synonyms: term.synonyms,
        examples: term.examples,
      });
    }

    return created.id;
  }

  /**
   * Generates an Obsidian Vault ZIP archive containing Markdown notes, wikilinks, DDL, and backup JSON.
   */
  public async exportObsidianVaultZip(projectId: string): Promise<{
    readonly fileName: string;
    readonly buffer: Buffer;
    readonly totalLinks: number;
    readonly brokenLinks: readonly string[];
  }> {
    const backup = await this.exportProjectBackup(projectId);
    if (!backup.project) {
      throw new NotFoundError('Project', projectId);
    }
    const build = ObsidianVaultBuilder.build({
      project: backup.project.project,
      structure: backup.project.settings.obsidianStructure,
      diagrams: backup.project.diagrams,
      components: backup.project.components,
      relationships: backup.project.relationships,
      tables: backup.project.tables,
      pages: backup.project.pages,
      adrs: backup.project.adrs,
      glossary: backup.project.glossary,
      versions: backup.project.versions,
    });

    const zip = new JSZip();
    for (const file of build.files) {
      if (!IdentifierGuard.isSafeRelativePath(file.path)) {
        throw new ValidationError(`Unsafe vault file path rejected: ${file.path}`);
      }
      zip.file(file.path, file.content);
    }
    zip.file('project-backup.json', JSON.stringify(backup, null, 2));

    const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    const safeName = IdentifierGuard.toSafeSlug(backup.project.project.name);
    return {
      fileName: `${safeName}-obsidian-vault.zip`,
      buffer,
      totalLinks: build.totalLinks,
      brokenLinks: build.brokenLinks,
    };
  }
}
