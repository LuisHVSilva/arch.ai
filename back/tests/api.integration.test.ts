import 'reflect-metadata';
import request from 'supertest';
import { DataTypes, Sequelize } from 'sequelize';
import { afterEach, describe, expect, it } from 'vitest';
import { AppServer } from '../src/presentation/AppServer';
import { DependencyContainer } from '../src/presentation/container';
import { DatabaseConnection } from '../src/shared/infrastructure/database/DatabaseConnection';
import { DemoSeed } from '../src/shared/infrastructure/database/seed';
import { AppConfig, StructuredLogger } from '../src/shared/infrastructure/runtime';

const silentLogger = new StructuredLogger();

async function createTestServer(): Promise<{ server: AppServer; db: Sequelize }> {
  const config = new AppConfig({ SQLITE_PATH: ':memory:', NODE_ENV: 'test' });
  const db = await DatabaseConnection.open(config, silentLogger);
  const services = DependencyContainer.build(db, silentLogger);
  return { server: new AppServer(config, services), db };
}

describe('REST API v1 integration', () => {
  let db: Sequelize | null = null;

  afterEach(async () => {
    if (db) {
      await db.close();
      db = null;
    }
  });

  it('serves health check and OpenAPI spec', async () => {
    const setup = await createTestServer();
    db = setup.db;

    const health = await request(setup.server.app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const spec = await request(setup.server.app).get('/api/v1/openapi.json');
    expect(spec.status).toBe(200);
    expect(spec.body.openapi).toBe('3.1.0');
  });

  it('supports full project, diagram, shared component, versioning, governance, import, Obsidian export, and backup round-trip', async () => {
    const setup = await createTestServer();
    db = setup.db;
    const app = setup.server.app;

    // Seed demo project and verify it loads cleanly
    const demoId = await DemoSeed.run(db);
    const demoRes = await request(app).get(`/api/v1/projects/${demoId}`);
    expect(demoRes.status).toBe(200);
    expect(demoRes.body.project.id).toBe(demoId);

    // Export Obsidian Vault ZIP and verify zero broken wikilinks
    const vaultRes = await request(app)
      .get(`/api/v1/projects/${demoId}/export/obsidian`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(vaultRes.status).toBe(200);
    expect(vaultRes.headers['content-type']).toContain('application/zip');
    expect(vaultRes.headers['x-vault-broken-links']).toBe('0');

    // Run governance evaluation on demo project
    const govRes = await request(app).post(`/api/v1/projects/${demoId}/governance/evaluate`).send({});
    expect(govRes.status).toBe(200);
    expect(govRes.body.rulesEvaluated).toBeGreaterThanOrEqual(3);

    // Export SQL DDL
    const ddlRes = await request(app).get(`/api/v1/projects/${demoId}/ddl?dialect=postgresql`);
    expect(ddlRes.status).toBe(200);
    expect(ddlRes.text).toContain('CREATE TABLE "orders"');

    // Create new project via API
    const createProj = await request(app)
      .post('/api/v1/projects')
      .send({ name: 'Integration App', description: 'API test project' });
    expect(createProj.status).toBe(201);
    const projectId = createProj.body.id as string;

    // Create diagram and components
    const diagRes = await request(app)
      .post(`/api/v1/projects/${projectId}/diagrams`)
      .send({ name: 'Core Flow', kind: 'execution', stage: 'AS-IS' });
    expect(diagRes.status).toBe(201);
    const diagramId = diagRes.body.id as string;

    const c1 = await request(app)
      .post(`/api/v1/projects/${projectId}/components`)
      .send({ name: 'UserController', componentType: 'Controller', layer: 'Presentation' });
    const c2 = await request(app)
      .post(`/api/v1/projects/${projectId}/components`)
      .send({ name: 'CreateUserUseCase', componentType: 'Use Case', layer: 'Application' });
    expect(c1.status).toBe(201);
    expect(c2.status).toBe(201);

    const rel = await request(app)
      .post(`/api/v1/projects/${projectId}/relationships`)
      .send({
        sourceComponentId: c1.body.id,
        targetComponentId: c2.body.id,
        relationshipType: 'Invocation',
        label: 'execute()',
      });
    expect(rel.status).toBe(201);

    const saveGraph = await request(app)
      .put(`/api/v1/diagrams/${diagramId}`)
      .send({
        nodes: [
          { id: 'n1', componentId: c1.body.id, x: 50, y: 50 },
          { id: 'n2', componentId: c2.body.id, x: 350, y: 50 },
        ],
        edges: [
          { id: 'e1', relationshipId: rel.body.id, sourceNodeId: 'n1', targetNodeId: 'n2' },
        ],
      });
    expect(saveGraph.status).toBe(200);
    expect(saveGraph.body.nodes).toHaveLength(2);

    // Snapshot & compare
    const snap = await request(app)
      .post(`/api/v1/diagrams/${diagramId}/versions`)
      .send({ versionName: 'v1.0', message: 'Initial baseline' });
    expect(snap.status).toBe(201);
    const diff = await request(app).get(`/api/v1/versions/${snap.body.id}/compare`);
    expect(diff.status).toBe(200);
    expect(diff.body.hasSemanticChanges).toBe(false);

    // Export Markdown & re-import preview
    const mdExport = await request(app).get(`/api/v1/diagrams/${diagramId}/export?format=markdown`);
    expect(mdExport.status).toBe(200);
    expect(mdExport.text).toContain('architecture-json');
    const preview = await request(app)
      .post('/api/v1/import/preview')
      .send({ rawText: mdExport.text, fileName: 'core-flow.md' });
    expect(preview.status).toBe(200);
    expect(preview.body.diagrams).toHaveLength(1);
    expect(preview.body.diagrams[0].components).toHaveLength(2);

    // Backup & transactional restore (project scope)
    const backup = await request(app).get(`/api/v1/projects/${projectId}/backup`);
    expect(backup.status).toBe(200);
    const restored = await request(app).post('/api/v1/backup/restore').send(backup.body);
    expect(restored.status).toBe(201);
    expect(restored.body.scope).toBe('project');
    expect(restored.body.projectId).not.toBe(projectId);

    // Verify historical snapshot preserved in restored project
    const restoredVersions = await request(app).get(`/api/v1/projects/${restored.body.projectId}/versions`);
    expect(restoredVersions.status).toBe(200);
    expect(restoredVersions.body.length).toBe(1);

    // Workspace backup & transactional restore
    const wsBackup = await request(app).get('/api/v1/workspaces/default-workspace/backup');
    expect(wsBackup.status).toBe(200);
    expect(wsBackup.body.scope).toBe('workspace');
    const wsRestored = await request(app).post('/api/v1/backup/restore').send(wsBackup.body);
    expect(wsRestored.status).toBe(201);
    expect(wsRestored.body.scope).toBe('workspace');
    expect(wsRestored.body.restoredProjectIds.length).toBeGreaterThanOrEqual(2);

    // Full application backup & transactional restore
    const appBackup = await request(app).get('/api/v1/backup/application');
    expect(appBackup.status).toBe(200);
    expect(appBackup.body.scope).toBe('application');

    // Reject invalid restore payload cleanly
    const badRestore = await request(app).post('/api/v1/backup/restore').send({ invalid: true });
    expect(badRestore.status).toBe(400);
  });

  it('migrates legacy v0 JSON projects table without losing data', async () => {
    const rawDb = new Sequelize({ dialect: 'sqlite', storage: ':memory:', logging: false });
    db = rawDb;
    const qi = rawDb.getQueryInterface();
    await qi.createTable('projects', {
      id: { type: DataTypes.STRING, primaryKey: true },
      payload: { type: DataTypes.TEXT, allowNull: false },
    });
    const legacy = {
      id: 'legacy-1',
      name: 'Legacy Shipping',
      diagrams: [
        {
          id: 'ld-1',
          name: 'Flow',
          folder: 'Shipping',
          kind: 'execution',
          stage: 'AS-IS',
          nodes: [{ id: 'ln-1', name: 'Route', kind: 'Route', layer: 'Presentation', description: '', members: [], x: 10, y: 20 }],
          edges: [],
          notes: 'Legacy note',
        },
      ],
      versions: [],
      documents: [{ id: 'doc-1', title: 'Old ADR', kind: 'ADR', body: 'Use SQLite' }],
    };
    await qi.bulkInsert('projects', [{ id: 'legacy-1', payload: JSON.stringify(legacy) }]);

    // Run migration runner on the legacy DB
    const { MigrationRunner } = await import('../src/shared/infrastructure/database/MigrationRunner');
    const applied = await new MigrationRunner(rawDb).runPending();
    expect(applied).toContain('001_initial_relational_schema');
    expect(applied).toContain('002_legacy_projects_migration');

    const [migrated] = await rawDb.query("SELECT name FROM projects WHERE id = 'legacy-1'");
    expect(Array.isArray(migrated) && migrated.length).toBe(1);
    const [adrs] = await rawDb.query("SELECT title FROM architecture_decisions WHERE project_id = 'legacy-1'");
    expect(Array.isArray(adrs) && adrs.length).toBe(1);
  });
});
