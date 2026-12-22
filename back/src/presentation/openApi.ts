/**
 * Builds the OpenAPI 3.1 specification document for Architecture Studio REST API v1.
 */
export class OpenApiSpec {
  /**
   * Returns a JSON-serializable OpenAPI 3.1 object.
   */
  public static build(): Readonly<Record<string, unknown>> {
    return {
      openapi: '3.1.0',
      info: {
        title: 'Architecture Studio API',
        version: '1.0.0',
        description:
          'Local REST API for modeling, versioning, documenting, governing, and exporting software architectures.',
      },
      servers: [{ url: 'http://127.0.0.1:3001', description: 'Local loopback server' }],
      paths: {
        '/api/v1/health': { get: { summary: 'Health check', responses: { '200': { description: 'OK' } } } },
        '/api/v1/workspaces': {
          get: { summary: 'List workspaces' },
          post: { summary: 'Create workspace' },
        },
        '/api/v1/projects': {
          get: { summary: 'List projects (paginated, filterable, searchable)' },
          post: { summary: 'Create project' },
        },
        '/api/v1/projects/recent': { get: { summary: 'List recently opened projects' } },
        '/api/v1/projects/{projectId}': {
          get: { summary: 'Get project details, settings, and folders' },
          patch: { summary: 'Update project metadata (supports expectedRevision)' },
          delete: { summary: 'Delete project' },
        },
        '/api/v1/projects/{projectId}/duplicate': { post: { summary: 'Deep duplicate project' } },
        '/api/v1/projects/{projectId}/settings': { put: { summary: 'Update project settings' } },
        '/api/v1/projects/{projectId}/folders': {
          get: { summary: 'List folders' },
          post: { summary: 'Create folder' },
        },
        '/api/v1/projects/{projectId}/diagrams': {
          get: { summary: 'List diagrams' },
          post: { summary: 'Create diagram' },
        },
        '/api/v1/diagrams/{diagramId}': {
          get: { summary: 'Get diagram detail with semantic components and visual nodes/edges' },
          put: { summary: 'Save diagram graph transactionally' },
          delete: { summary: 'Delete diagram' },
        },
        '/api/v1/diagrams/{diagramId}/duplicate': { post: { summary: 'Duplicate diagram (e.g., TO-BE)' } },
        '/api/v1/diagrams/{diagramId}/export': { get: { summary: 'Export diagram as Markdown or Mermaid' } },
        '/api/v1/diagrams/{diagramId}/versions': { post: { summary: 'Create immutable diagram snapshot' } },
        '/api/v1/projects/{projectId}/components': {
          get: { summary: 'List shared semantic components' },
          post: { summary: 'Create semantic component' },
        },
        '/api/v1/components/{componentId}': {
          patch: { summary: 'Update shared component across all active diagrams' },
          delete: { summary: 'Delete semantic component' },
        },
        '/api/v1/projects/{projectId}/relationships': {
          get: { summary: 'List semantic relationships' },
          post: { summary: 'Create semantic relationship' },
        },
        '/api/v1/projects/{projectId}/tables': {
          get: { summary: 'List ERD database tables' },
          post: { summary: 'Create ERD database table' },
        },
        '/api/v1/projects/{projectId}/ddl': { get: { summary: 'Export SQL DDL (sqlite | postgresql)' } },
        '/api/v1/projects/{projectId}/versions': { get: { summary: 'List diagram/project snapshots' } },
        '/api/v1/versions/{versionId}/compare': { get: { summary: 'Compare snapshot vs snapshot or live diagram' } },
        '/api/v1/versions/{versionId}/restore': { post: { summary: 'Restore snapshot preserving history' } },
        '/api/v1/projects/{projectId}/docs': {
          get: { summary: 'List documentation pages' },
          post: { summary: 'Create documentation page' },
        },
        '/api/v1/projects/{projectId}/adrs': {
          get: { summary: 'List Architecture Decision Records' },
          post: { summary: 'Create ADR' },
        },
        '/api/v1/projects/{projectId}/glossary': {
          get: { summary: 'List Ubiquitous Language terms' },
          post: { summary: 'Create glossary term' },
        },
        '/api/v1/projects/{projectId}/rules': {
          get: { summary: 'List governance rules' },
          post: { summary: 'Create governance rule' },
        },
        '/api/v1/projects/{projectId}/governance/evaluate': { post: { summary: 'Run governance validation' } },
        '/api/v1/import/preview': { post: { summary: 'Preview Markdown/Mermaid import' } },
        '/api/v1/import/markdown': { post: { summary: 'Import Markdown/Mermaid into project' } },
        '/api/v1/projects/{projectId}/backup': { get: { summary: 'Download project JSON backup' } },
        '/api/v1/workspaces/{workspaceId}/backup': { get: { summary: 'Download workspace JSON backup' } },
        '/api/v1/backup/application': { get: { summary: 'Download full application JSON backup' } },
        '/api/v1/backup/restore': { post: { summary: 'Restore project, workspace, or application backup transactionally' } },
        '/api/v1/projects/{projectId}/export/obsidian': { get: { summary: 'Download Obsidian Vault ZIP' } },
      },
    };
  }
}
