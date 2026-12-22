import cors from 'cors';
import express, { type Express } from 'express';
import { z } from 'zod';
import {
  ADR_STATUSES,
  DIAGRAM_KINDS,
  DIAGRAM_STAGES,
  DOCUMENTATION_PAGE_TYPES,
  DomainConstants,
  RULE_SEVERITIES,
  RULE_TYPES,
  VISIBILITY_MODIFIERS,
} from '../shared/domain/types';
import type { AppConfig } from '../shared/infrastructure/runtime';
import type { AppServices } from './container';
import { asyncRoute, createErrorHandler, parseOrThrow } from './middleware';
import { OpenApiSpec } from './openApi';

const createWorkspaceSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
});

const createProjectSchema = z.object({
  workspaceId: z.string().min(1).optional(),
  name: z.string().min(1).max(200),
  description: z.string().max(4000).optional(),
  tags: z.array(z.string()).optional(),
});

const updateProjectSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(4000).optional(),
  tags: z.array(z.string()).optional(),
  workspaceId: z.string().min(1).optional(),
  expectedRevision: z.number().int().positive().optional(),
  markOpened: z.boolean().optional(),
});

const createDiagramSchema = z.object({
  name: z.string().min(1).max(200),
  kind: z.enum(DIAGRAM_KINDS).default('execution'),
  stage: z.enum(DIAGRAM_STAGES).optional(),
  folderId: z.string().nullable().optional(),
  notes: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});

const saveDiagramGraphSchema = z.object({
  expectedRevision: z.number().int().positive().optional(),
  name: z.string().min(1).max(200).optional(),
  folderId: z.string().nullable().optional(),
  kind: z.enum(DIAGRAM_KINDS).optional(),
  stage: z.enum(DIAGRAM_STAGES).optional(),
  notes: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
  nodes: z.array(
    z.object({
      id: z.string().min(1),
      componentId: z.string().min(1),
      parentNodeId: z.string().nullable().default(null),
      x: z.number(),
      y: z.number(),
      width: z.number().positive().default(220),
      height: z.number().positive().default(110),
      zIndex: z.number().int().default(0),
      style: z.record(z.unknown()).default({}),
      isCollapsed: z.boolean().default(false),
    }),
  ),
  edges: z.array(
    z.object({
      id: z.string().min(1),
      relationshipId: z.string().min(1),
      sourceNodeId: z.string().min(1),
      targetNodeId: z.string().min(1),
      labelOverride: z.string().nullable().default(null),
      edgeOrder: z.number().int().default(0),
      style: z.record(z.unknown()).default({}),
      waypoints: z.array(z.object({ x: z.number(), y: z.number() })).default([]),
    }),
  ),
});

const attributeSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  dataType: z.string().catch('unknown'),
  visibility: z.enum(VISIBILITY_MODIFIERS).catch('public'),
  isStatic: z.boolean().catch(false),
  isReadonly: z.boolean().catch(false),
  defaultValue: z.string().nullable().catch(null),
  description: z.string().catch(''),
  sortOrder: z.number().int().catch(0),
});

const methodSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1),
  parameters: z
    .array(z.object({ name: z.string(), type: z.string(), optional: z.boolean().optional() }))
    .catch([]),
  returnType: z.string().catch('void'),
  visibility: z.enum(VISIBILITY_MODIFIERS).catch('public'),
  isStatic: z.boolean().catch(false),
  isAbstract: z.boolean().catch(false),
  description: z.string().catch(''),
  sortOrder: z.number().int().catch(0),
});

const createComponentSchema = z.object({
  stableKey: z.string().optional(),
  name: z.string().min(1).max(200),
  componentType: z.string().min(1).max(60),
  layer: z.string().max(80).optional(),
  moduleName: z.string().max(120).optional(),
  stereotype: z.string().max(80).optional(),
  description: z.string().optional(),
  sourcePath: z.string().max(500).optional(),
  sourceSymbol: z.string().max(200).optional(),
  tags: z.array(z.string()).optional(),
  properties: z.record(z.unknown()).optional(),
  attributes: z.array(attributeSchema).optional(),
  methods: z.array(methodSchema).optional(),
});

const createRelationshipSchema = z.object({
  sourceComponentId: z.string().min(1),
  targetComponentId: z.string().min(1),
  relationshipType: z.string().min(1).max(60),
  label: z.string().max(240).optional(),
  description: z.string().optional(),
  multiplicitySource: z.string().max(40).optional(),
  multiplicityTarget: z.string().max(40).optional(),
  properties: z.record(z.unknown()).optional(),
});

const createTableSchema = z.object({
  componentId: z.string().nullable().optional(),
  schemaName: z.string().optional(),
  tableName: z.string().min(1).max(160),
  description: z.string().optional(),
  columns: z
    .array(
      z.object({
        id: z.string().optional(),
        columnName: z.string().min(1),
        dataType: z.string().min(1),
        isPrimaryKey: z.boolean().catch(false),
        isNullable: z.boolean().catch(true),
        isUnique: z.boolean().catch(false),
        defaultValue: z.string().nullable().catch(null),
        referencesTable: z.string().nullable().catch(null),
        referencesColumn: z.string().nullable().catch(null),
        description: z.string().catch(''),
        sortOrder: z.number().int().catch(0),
      }),
    )
    .optional(),
  constraints: z
    .array(
      z.object({
        id: z.string().optional(),
        constraintName: z.string().min(1),
        constraintType: z.enum(['PRIMARY_KEY', 'FOREIGN_KEY', 'UNIQUE', 'INDEX', 'CHECK']),
        columns: z.array(z.string()).catch([]),
        referencesTable: z.string().nullable().catch(null),
        referencesColumns: z.array(z.string()).catch([]),
        expression: z.string().nullable().catch(null),
      }),
    )
    .optional(),
});

const createRuleSchema = z.object({
  ruleKey: z.string().min(1).max(100),
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  ruleType: z.enum(RULE_TYPES),
  severity: z.enum(RULE_SEVERITIES),
  enabled: z.boolean().optional(),
  config: z.record(z.unknown()).optional(),
  exceptions: z.array(z.string()).optional(),
});

/**
 * Configures and starts the local loopback-only Express REST API v1 server.
 */
export class AppServer {
  public readonly app: Express;

  /**
   * Builds the Express application with all `/api/v1/*` routes and middleware.
   */
  public constructor(
    private readonly config: AppConfig,
    private readonly services: AppServices,
  ) {
    this.app = express();
    this.configureMiddleware();
    this.configureRoutes();
    this.app.use(createErrorHandler(this.services.logger));
  }

  /**
   * Starts listening strictly on the configured host (defaults to `127.0.0.1`).
   */
  public start(): void {
    this.app.listen(this.config.port, this.config.host, () => {
      this.services.logger.info('Architecture Studio API listening', {
        url: `http://${this.config.host}:${this.config.port}`,
      });
    });
  }

  private configureMiddleware(): void {
    this.app.use(
      cors({
        origin: (origin, callback) => {
          if (!origin || this.config.corsOrigins.includes(origin)) {
            callback(null, true);
          } else {
            callback(null, false);
          }
        },
        credentials: false,
      }),
    );
    this.app.use(express.json({ limit: this.config.jsonBodyLimit }));
    this.app.use((_req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('X-Frame-Options', 'DENY');
      next();
    });
  }

  private configureRoutes(): void {
    const router = express.Router();

    // Health & OpenAPI
    const healthHandler = asyncRoute(async (_req, res) => {
      res.json({
        status: 'ok',
        version: '1.0.0',
        architectureFormat: DomainConstants.ARCHITECTURE_FORMAT_VERSION,
        timestamp: new Date().toISOString(),
      });
    });
    this.app.get('/api/health', healthHandler);
    router.get('/health', healthHandler);
    router.get('/openapi.json', (_req, res) => {
      res.json(OpenApiSpec.build());
    });

    // Workspaces
    router.get(
      '/workspaces',
      asyncRoute(async (_req, res) => {
        res.json(await this.services.workspace.listWorkspaces());
      }),
    );
    router.post(
      '/workspaces',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(createWorkspaceSchema, req.body);
        res.status(201).json(await this.services.workspace.createWorkspace(body));
      }),
    );
    router.patch(
      '/workspaces/:id',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(createWorkspaceSchema.partial(), req.body);
        res.json(await this.services.workspace.updateWorkspace(String(req.params.id), body));
      }),
    );
    router.delete(
      '/workspaces/:id',
      asyncRoute(async (req, res) => {
        await this.services.workspace.deleteWorkspace(String(req.params.id));
        res.sendStatus(204);
      }),
    );

    // Projects
    router.get(
      '/projects/recent',
      asyncRoute(async (req, res) => {
        const limit = Number(req.query.limit ?? 10);
        res.json(await this.services.workspace.listRecentProjects(Number.isFinite(limit) ? limit : 10));
      }),
    );
    router.get(
      '/projects',
      asyncRoute(async (req, res) => {
        const page = Number(req.query.page ?? DomainConstants.DEFAULT_PAGE);
        const pageSize = Number(req.query.pageSize ?? DomainConstants.DEFAULT_PAGE_SIZE);
        const result = await this.services.workspace.listProjects({
          page: Number.isFinite(page) ? page : 1,
          pageSize: Number.isFinite(pageSize) ? pageSize : 50,
          workspaceId: typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined,
          search: typeof req.query.search === 'string' ? req.query.search : undefined,
          sortBy: typeof req.query.sortBy === 'string' ? req.query.sortBy : undefined,
          sortOrder: req.query.sortOrder === 'asc' ? 'asc' : 'desc',
        });
        res.json(result);
      }),
    );
    router.post(
      '/projects',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(createProjectSchema, req.body);
        res.status(201).json(await this.services.workspace.createProject(body));
      }),
    );
    router.get(
      '/projects/:projectId',
      asyncRoute(async (req, res) => {
        res.json(await this.services.workspace.getProject(String(req.params.projectId)));
      }),
    );
    router.patch(
      '/projects/:projectId',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(updateProjectSchema, req.body);
        res.json(await this.services.workspace.updateProject(String(req.params.projectId), body));
      }),
    );
    router.post(
      '/projects/:projectId/duplicate',
      asyncRoute(async (req, res) => {
        const name = typeof req.body?.name === 'string' ? req.body.name : undefined;
        res
          .status(201)
          .json(await this.services.workspace.duplicateProject(String(req.params.projectId), name));
      }),
    );
    router.delete(
      '/projects/:projectId',
      asyncRoute(async (req, res) => {
        await this.services.workspace.deleteProject(String(req.params.projectId));
        res.sendStatus(204);
      }),
    );
    router.put(
      '/projects/:projectId/settings',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(
          z.object({
            defaultTheme: z.enum(['dark', 'light']).optional(),
            defaultLayoutDirection: z.enum(['RIGHT', 'DOWN', 'LEFT', 'UP']).optional(),
            layerOrder: z.array(z.string()).optional(),
            autosaveIntervalMs: z.number().int().min(500).max(60000).optional(),
            extra: z.record(z.unknown()).optional(),
          }),
          req.body,
        );
        res.json(
          await this.services.workspace.updateSettings(String(req.params.projectId), body),
        );
      }),
    );

    // Folders
    router.get(
      '/projects/:projectId/folders',
      asyncRoute(async (req, res) => {
        res.json(await this.services.workspace.listFolders(String(req.params.projectId)));
      }),
    );
    router.post(
      '/projects/:projectId/folders',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(
          z.object({
            name: z.string().min(1).max(200),
            parentId: z.string().nullable().optional(),
            sortOrder: z.number().int().optional(),
          }),
          req.body,
        );
        res
          .status(201)
          .json(await this.services.workspace.createFolder(String(req.params.projectId), body));
      }),
    );
    router.patch(
      '/folders/:folderId',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(
          z.object({
            name: z.string().min(1).max(200).optional(),
            parentId: z.string().nullable().optional(),
            sortOrder: z.number().int().optional(),
          }),
          req.body,
        );
        res.json(await this.services.workspace.updateFolder(String(req.params.folderId), body));
      }),
    );
    router.delete(
      '/folders/:folderId',
      asyncRoute(async (req, res) => {
        await this.services.workspace.deleteFolder(String(req.params.folderId));
        res.sendStatus(204);
      }),
    );

    // Diagrams
    router.get(
      '/projects/:projectId/diagrams',
      asyncRoute(async (req, res) => {
        res.json(
          await this.services.modeling.listDiagrams(String(req.params.projectId), {
            folderId: typeof req.query.folderId === 'string' ? req.query.folderId : undefined,
            kind: typeof req.query.kind === 'string' ? req.query.kind : undefined,
            search: typeof req.query.search === 'string' ? req.query.search : undefined,
          }),
        );
      }),
    );
    router.post(
      '/projects/:projectId/diagrams',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(createDiagramSchema, req.body);
        res
          .status(201)
          .json(await this.services.modeling.createDiagram(String(req.params.projectId), body));
      }),
    );
    router.get(
      '/diagrams/:diagramId',
      asyncRoute(async (req, res) => {
        res.json(await this.services.modeling.getDiagramDetail(String(req.params.diagramId)));
      }),
    );
    router.put(
      '/diagrams/:diagramId',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(saveDiagramGraphSchema, req.body);
        res.json(
          await this.services.modeling.saveDiagramGraph(String(req.params.diagramId), {
            expectedRevision: body.expectedRevision,
            name: body.name,
            folderId: body.folderId,
            kind: body.kind,
            stage: body.stage,
            notes: body.notes,
            metadata: body.metadata,
            nodes: body.nodes.map((n) => ({
              id: n.id,
              componentId: n.componentId,
              parentNodeId: n.parentNodeId ?? null,
              x: n.x,
              y: n.y,
              width: n.width ?? 220,
              height: n.height ?? 110,
              zIndex: n.zIndex ?? 0,
              style: n.style ?? {},
              isCollapsed: n.isCollapsed ?? false,
            })),
            edges: body.edges.map((e, idx) => ({
              id: e.id,
              relationshipId: e.relationshipId,
              sourceNodeId: e.sourceNodeId,
              targetNodeId: e.targetNodeId,
              labelOverride: e.labelOverride ?? null,
              edgeOrder: e.edgeOrder ?? idx,
              style: e.style ?? {},
              waypoints: e.waypoints ?? [],
            })),
          }),
        );
      }),
    );
    router.post(
      '/diagrams/:diagramId/duplicate',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(
          z.object({ name: z.string().optional(), stage: z.enum(DIAGRAM_STAGES).optional() }),
          req.body ?? {},
        );
        res
          .status(201)
          .json(await this.services.modeling.duplicateDiagram(String(req.params.diagramId), body));
      }),
    );
    router.delete(
      '/diagrams/:diagramId',
      asyncRoute(async (req, res) => {
        await this.services.modeling.deleteDiagram(String(req.params.diagramId));
        res.sendStatus(204);
      }),
    );
    router.get(
      '/diagrams/:diagramId/export',
      asyncRoute(async (req, res) => {
        const format = req.query.format === 'mermaid' ? 'mermaid' : 'markdown';
        const content = await this.services.interoperability.exportDiagram(
          String(req.params.diagramId),
          format,
        );
        res.type(format === 'mermaid' ? 'text/plain' : 'text/markdown').send(content);
      }),
    );

    // Semantic Components
    router.get(
      '/projects/:projectId/components',
      asyncRoute(async (req, res) => {
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        res.json(await this.services.modeling.listComponents(String(req.params.projectId), search));
      }),
    );
    router.post(
      '/projects/:projectId/components',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(createComponentSchema, req.body);
        res
          .status(201)
          .json(await this.services.modeling.createComponent(String(req.params.projectId), body));
      }),
    );
    router.patch(
      '/components/:componentId',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(createComponentSchema.partial(), req.body);
        res.json(await this.services.modeling.updateComponent(String(req.params.componentId), body));
      }),
    );
    router.get(
      '/components/:componentId/usage',
      asyncRoute(async (req, res) => {
        res.json(await this.services.modeling.getComponentUsage(String(req.params.componentId)));
      }),
    );
    router.delete(
      '/components/:componentId',
      asyncRoute(async (req, res) => {
        await this.services.modeling.deleteComponent(String(req.params.componentId));
        res.sendStatus(204);
      }),
    );

    // Semantic Relationships
    router.get(
      '/projects/:projectId/relationships',
      asyncRoute(async (req, res) => {
        res.json(await this.services.modeling.listRelationships(String(req.params.projectId)));
      }),
    );
    router.post(
      '/projects/:projectId/relationships',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(createRelationshipSchema, req.body);
        res
          .status(201)
          .json(await this.services.modeling.createRelationship(String(req.params.projectId), body));
      }),
    );
    router.patch(
      '/relationships/:relationshipId',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(createRelationshipSchema.partial(), req.body);
        res.json(
          await this.services.modeling.updateRelationship(String(req.params.relationshipId), body),
        );
      }),
    );
    router.delete(
      '/relationships/:relationshipId',
      asyncRoute(async (req, res) => {
        await this.services.modeling.deleteRelationship(String(req.params.relationshipId));
        res.sendStatus(204);
      }),
    );

    // Database Tables & SQL DDL
    router.get(
      '/projects/:projectId/tables',
      asyncRoute(async (req, res) => {
        res.json(await this.services.modeling.listDatabaseTables(String(req.params.projectId)));
      }),
    );
    router.post(
      '/projects/:projectId/tables',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(createTableSchema, req.body);
        res
          .status(201)
          .json(await this.services.modeling.createDatabaseTable(String(req.params.projectId), body));
      }),
    );
    router.patch(
      '/tables/:tableId',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(createTableSchema.partial(), req.body);
        res.json(await this.services.modeling.updateDatabaseTable(String(req.params.tableId), body));
      }),
    );
    router.delete(
      '/tables/:tableId',
      asyncRoute(async (req, res) => {
        await this.services.modeling.deleteDatabaseTable(String(req.params.tableId));
        res.sendStatus(204);
      }),
    );
    router.get(
      '/projects/:projectId/ddl',
      asyncRoute(async (req, res) => {
        const dialect = req.query.dialect === 'postgresql' ? 'postgresql' : 'sqlite';
        const ddl = await this.services.modeling.exportSqlDdl(String(req.params.projectId), dialect);
        res.type('text/plain').send(ddl);
      }),
    );

    // Versioning
    router.get(
      '/projects/:projectId/versions',
      asyncRoute(async (req, res) => {
        const diagramId = typeof req.query.diagramId === 'string' ? req.query.diagramId : undefined;
        res.json(await this.services.versioning.listVersions(String(req.params.projectId), diagramId));
      }),
    );
    router.post(
      '/diagrams/:diagramId/versions',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(
          z.object({
            versionName: z.string().min(1).max(120),
            message: z.string().optional(),
            stage: z.enum(DIAGRAM_STAGES).optional(),
          }),
          req.body,
        );
        res
          .status(201)
          .json(await this.services.versioning.createDiagramSnapshot(String(req.params.diagramId), body));
      }),
    );
    router.get(
      '/versions/:versionId/compare',
      asyncRoute(async (req, res) => {
        const other = typeof req.query.to === 'string' ? req.query.to : undefined;
        res.json(await this.services.versioning.compareVersion(String(req.params.versionId), other));
      }),
    );
    router.post(
      '/versions/:versionId/restore',
      asyncRoute(async (req, res) => {
        res.json(await this.services.versioning.restoreVersion(String(req.params.versionId)));
      }),
    );

    // Documentation, ADRs, Glossary
    router.get(
      '/projects/:projectId/docs',
      asyncRoute(async (req, res) => {
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        res.json(await this.services.documentation.listPages(String(req.params.projectId), search));
      }),
    );
    router.post(
      '/projects/:projectId/docs',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(
          z.object({
            title: z.string().min(1).max(240),
            pageType: z.enum(DOCUMENTATION_PAGE_TYPES).optional(),
            bodyMarkdown: z.string().optional(),
            tags: z.array(z.string()).optional(),
            relatedComponentIds: z.array(z.string()).optional(),
            relatedDiagramIds: z.array(z.string()).optional(),
          }),
          req.body,
        );
        res
          .status(201)
          .json(await this.services.documentation.createPage(String(req.params.projectId), body));
      }),
    );
    router.patch(
      '/docs/:pageId',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(
          z.object({
            title: z.string().min(1).max(240).optional(),
            pageType: z.enum(DOCUMENTATION_PAGE_TYPES).optional(),
            bodyMarkdown: z.string().optional(),
            tags: z.array(z.string()).optional(),
            relatedComponentIds: z.array(z.string()).optional(),
            relatedDiagramIds: z.array(z.string()).optional(),
          }),
          req.body,
        );
        res.json(await this.services.documentation.updatePage(String(req.params.pageId), body));
      }),
    );
    router.delete(
      '/docs/:pageId',
      asyncRoute(async (req, res) => {
        await this.services.documentation.deletePage(String(req.params.pageId));
        res.sendStatus(204);
      }),
    );

    router.get(
      '/projects/:projectId/adrs',
      asyncRoute(async (req, res) => {
        res.json(await this.services.documentation.listAdrs(String(req.params.projectId)));
      }),
    );
    router.post(
      '/projects/:projectId/adrs',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(
          z.object({
            adrKey: z.string().optional(),
            title: z.string().min(1).max(240),
            status: z.enum(ADR_STATUSES).optional(),
            contextMd: z.string().optional(),
            decisionMd: z.string().optional(),
            alternativesMd: z.string().optional(),
            consequencesMd: z.string().optional(),
            decisionDate: z.string().optional(),
            relatedComponentIds: z.array(z.string()).optional(),
            relatedDiagramIds: z.array(z.string()).optional(),
            supersededById: z.string().nullable().optional(),
          }),
          req.body,
        );
        res
          .status(201)
          .json(await this.services.documentation.createAdr(String(req.params.projectId), body));
      }),
    );
    router.patch(
      '/adrs/:adrId',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(
          z.object({
            title: z.string().min(1).max(240).optional(),
            status: z.enum(ADR_STATUSES).optional(),
            contextMd: z.string().optional(),
            decisionMd: z.string().optional(),
            alternativesMd: z.string().optional(),
            consequencesMd: z.string().optional(),
            decisionDate: z.string().optional(),
            supersededById: z.string().nullable().optional(),
          }),
          req.body,
        );
        res.json(await this.services.documentation.updateAdr(String(req.params.adrId), body));
      }),
    );
    router.delete(
      '/adrs/:adrId',
      asyncRoute(async (req, res) => {
        await this.services.documentation.deleteAdr(String(req.params.adrId));
        res.sendStatus(204);
      }),
    );

    router.get(
      '/projects/:projectId/glossary',
      asyncRoute(async (req, res) => {
        res.json(await this.services.documentation.listGlossary(String(req.params.projectId)));
      }),
    );
    router.post(
      '/projects/:projectId/glossary',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(
          z.object({
            term: z.string().min(1).max(200),
            definition: z.string().optional(),
            boundedContext: z.string().optional(),
            synonyms: z.array(z.string()).optional(),
            examples: z.array(z.string()).optional(),
          }),
          req.body,
        );
        res
          .status(201)
          .json(
            await this.services.documentation.createGlossaryTerm(String(req.params.projectId), body),
          );
      }),
    );
    router.patch(
      '/glossary/:termId',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(
          z.object({
            term: z.string().min(1).max(200).optional(),
            definition: z.string().optional(),
            boundedContext: z.string().optional(),
            synonyms: z.array(z.string()).optional(),
            examples: z.array(z.string()).optional(),
          }),
          req.body,
        );
        res.json(await this.services.documentation.updateGlossaryTerm(String(req.params.termId), body));
      }),
    );
    router.delete(
      '/glossary/:termId',
      asyncRoute(async (req, res) => {
        await this.services.documentation.deleteGlossaryTerm(String(req.params.termId));
        res.sendStatus(204);
      }),
    );

    // Governance
    router.get(
      '/projects/:projectId/rules',
      asyncRoute(async (req, res) => {
        res.json(await this.services.governance.listRules(String(req.params.projectId)));
      }),
    );
    router.post(
      '/projects/:projectId/rules',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(createRuleSchema, req.body);
        res
          .status(201)
          .json(await this.services.governance.createRule(String(req.params.projectId), body));
      }),
    );
    router.patch(
      '/rules/:ruleId',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(createRuleSchema.partial(), req.body);
        res.json(await this.services.governance.updateRule(String(req.params.ruleId), body));
      }),
    );
    router.delete(
      '/rules/:ruleId',
      asyncRoute(async (req, res) => {
        await this.services.governance.deleteRule(String(req.params.ruleId));
        res.sendStatus(204);
      }),
    );
    router.post(
      '/projects/:projectId/governance/evaluate',
      asyncRoute(async (req, res) => {
        const diagramId = typeof req.body?.diagramId === 'string' ? req.body.diagramId : undefined;
        res.json(await this.services.governance.evaluate(String(req.params.projectId), diagramId));
      }),
    );

    // Import, Backup, Restore, Obsidian Export
    router.post(
      '/import/preview',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(
          z.object({ rawText: z.string().min(1), fileName: z.string().optional() }),
          req.body,
        );
        res.json(this.services.interoperability.previewImport(body.rawText, body.fileName));
      }),
    );
    router.post(
      '/import/markdown',
      asyncRoute(async (req, res) => {
        const body = parseOrThrow(
          z.object({
            rawText: z.string().min(1),
            fileName: z.string().optional(),
            projectId: z.string().optional(),
            newProjectName: z.string().optional(),
            conflictStrategy: z.enum(['reuse', 'suffix']).optional(),
          }),
          req.body,
        );
        res.status(201).json(await this.services.interoperability.importMarkdown(body));
      }),
    );
    router.get(
      '/projects/:projectId/backup',
      asyncRoute(async (req, res) => {
        const backup = await this.services.interoperability.exportProjectBackup(
          String(req.params.projectId),
        );
        res.setHeader('Content-Disposition', 'attachment; filename="project-backup.json"');
        res.json(backup);
      }),
    );
    router.get(
      '/workspaces/:workspaceId/backup',
      asyncRoute(async (req, res) => {
        const backup = await this.services.interoperability.exportWorkspaceBackup(
          String(req.params.workspaceId),
        );
        res.setHeader('Content-Disposition', 'attachment; filename="workspace-backup.json"');
        res.json(backup);
      }),
    );
    router.get(
      '/backup/application',
      asyncRoute(async (_req, res) => {
        const backup = await this.services.interoperability.exportApplicationBackup();
        res.setHeader('Content-Disposition', 'attachment; filename="architecture-studio-backup.json"');
        res.json(backup);
      }),
    );
    router.post(
      '/backup/restore',
      asyncRoute(async (req, res) => {
        res.status(201).json(await this.services.interoperability.restoreProjectBackup(req.body));
      }),
    );
    router.get(
      '/projects/:projectId/export/obsidian',
      asyncRoute(async (req, res) => {
        const result = await this.services.interoperability.exportObsidianVaultZip(
          String(req.params.projectId),
        );
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);
        res.setHeader('X-Vault-Total-Links', String(result.totalLinks));
        res.setHeader('X-Vault-Broken-Links', String(result.brokenLinks.length));
        res.send(result.buffer);
      }),
    );

    this.app.use('/api/v1', router);
  }
}
