import { Sequelize } from 'sequelize';
import type { ILogger } from '../../application/ports';
import type { AppConfig } from '../runtime';
import { MigrationRunner } from './MigrationRunner';
import { registerModels } from './models';

/**
 * Factory and lifecycle manager for the Sequelize database connection.
 * Supports SQLite by default and PostgreSQL via `DATABASE_URL`.
 */
export class DatabaseConnection {
  /**
   * Opens the database, enforces SQLite foreign keys, runs pending migrations, and initializes ORM models.
   *
   * @param config Resolved application configuration.
   * @param logger Optional structured logger.
   * @returns Ready-to-use Sequelize instance.
   */
  public static async open(config: AppConfig, logger?: ILogger): Promise<Sequelize> {
    const sequelize = config.databaseUrl
      ? new Sequelize(config.databaseUrl, { logging: false })
      : new Sequelize({
          dialect: 'sqlite',
          storage: config.sqlitePath,
          logging: false,
        });

    await sequelize.authenticate();

    if (sequelize.getDialect() === 'sqlite') {
      await sequelize.query('PRAGMA foreign_keys = ON;');
      if (config.sqlitePath !== ':memory:') {
        await sequelize.query('PRAGMA journal_mode = WAL;');
      }
    }

    const runner = new MigrationRunner(sequelize, logger);
    await runner.runPending();

    registerModels(sequelize);
    logger?.info('Database initialized', {
      dialect: sequelize.getDialect(),
      storage: config.databaseUrl ? 'DATABASE_URL' : config.sqlitePath,
    });

    return sequelize;
  }
}
