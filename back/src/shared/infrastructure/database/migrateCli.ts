import 'reflect-metadata';
import { AppConfig, StructuredLogger } from '../runtime';
import { DatabaseConnection } from './DatabaseConnection';

/**
 * CLI entry point for applying pending database migrations.
 */
class MigrateCli {
  /**
   * Executes migrations and closes the connection cleanly.
   */
  public static async run(): Promise<void> {
    const logger = new StructuredLogger();
    const config = new AppConfig();
    const db = await DatabaseConnection.open(config, logger);
    await db.close();
    logger.info('Migration CLI completed');
  }
}

void MigrateCli.run().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
