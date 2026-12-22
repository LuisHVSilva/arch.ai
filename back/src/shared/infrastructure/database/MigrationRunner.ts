import { DataTypes, type Sequelize } from 'sequelize';
import type { ILogger } from '../../application/ports';
import {
  InitialRelationalSchemaMigration,
  type IMigration,
} from './migrations/001_initial_relational_schema';
import { LegacyProjectsMigration } from './migrations/002_legacy_projects_migration';

/**
 * Applies ordered, idempotent schema migrations recorded in `schema_migrations`.
 */
export class MigrationRunner {
  private readonly migrations: readonly IMigration[];

  /**
   * Creates a migration runner with the canonical ordered migration set.
   *
   * @param sequelize Active Sequelize instance.
   * @param logger Optional structured logger.
   * @param migrations Override list for testing.
   */
  public constructor(
    private readonly sequelize: Sequelize,
    private readonly logger?: ILogger,
    migrations?: readonly IMigration[],
  ) {
    this.migrations = migrations ?? [
      new InitialRelationalSchemaMigration(),
      new LegacyProjectsMigration(),
    ];
  }

  /**
   * Ensures `schema_migrations` exists and executes every pending migration in order.
   *
   * @returns List of migration IDs applied during this invocation.
   */
  public async runPending(): Promise<string[]> {
    const qi = this.sequelize.getQueryInterface();
    const tables = (await qi.showAllTables()).map((t) => String(t).toLowerCase());
    if (!tables.includes('schema_migrations')) {
      await qi.createTable('schema_migrations', {
        id: { type: DataTypes.STRING(128), primaryKey: true },
        description: { type: DataTypes.STRING(300), allowNull: false },
        applied_at: { type: DataTypes.STRING(40), allowNull: false },
      });
    }

    const [appliedRows] = await this.sequelize.query('SELECT id FROM schema_migrations');
    const appliedIds = new Set<string>(
      Array.isArray(appliedRows)
        ? appliedRows.map((row) => String((row as { id: string }).id))
        : [],
    );

    const appliedNow: string[] = [];
    for (const migration of this.migrations) {
      if (appliedIds.has(migration.id)) {
        continue;
      }
      this.logger?.info('Applying database migration', { migrationId: migration.id });
      await migration.up(qi);
      await qi.bulkInsert('schema_migrations', [
        {
          id: migration.id,
          description: migration.description,
          applied_at: new Date().toISOString(),
        },
      ]);
      appliedNow.push(migration.id);
    }

    return appliedNow;
  }
}
