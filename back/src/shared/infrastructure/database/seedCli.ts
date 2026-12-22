import 'reflect-metadata';
import { AppConfig, StructuredLogger } from '../runtime';
import { DatabaseConnection } from './DatabaseConnection';
import { DemoSeed } from './seed';

/**
 * CLI entry point for seeding the demonstration project.
 */
class SeedCli {
  /**
   * Runs migrations and inserts demo data if absent.
   */
  public static async run(): Promise<void> {
    const logger = new StructuredLogger();
    const config = new AppConfig();
    const db = await DatabaseConnection.open(config, logger);
    const projectId = await DemoSeed.run(db);
    await db.close();
    logger.info('Seed CLI completed', { projectId });
  }
}

void SeedCli.run().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
