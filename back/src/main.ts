import 'reflect-metadata';
import { AppServer } from './presentation/AppServer';
import { DependencyContainer } from './presentation/container';
import { DatabaseConnection } from './shared/infrastructure/database/DatabaseConnection';
import { DemoSeed } from './shared/infrastructure/database/seed';
import { AppConfig, StructuredLogger } from './shared/infrastructure/runtime';

/**
 * Application composition root.
 */
class Bootstrap {
  /**
   * Initializes configuration, database, migrations, optional demo seed, DI container, and HTTP server.
   */
  public static async start(): Promise<void> {
    const logger = new StructuredLogger();
    const config = new AppConfig();
    const sequelize = await DatabaseConnection.open(config, logger);

    if (process.env.SEED_DEMO === 'true') {
      await DemoSeed.run(sequelize);
    }

    const services = DependencyContainer.build(sequelize, logger);
    const server = new AppServer(config, services);
    server.start();
  }
}

void Bootstrap.start().catch((error: unknown) => {
  console.error('Fatal startup error:', error);
  process.exitCode = 1;
});
