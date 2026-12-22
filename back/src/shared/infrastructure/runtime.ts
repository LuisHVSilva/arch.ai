import { randomUUID } from 'node:crypto';
import type { IClock, IIdGenerator, ILogger } from '../application/ports';

/**
 * Runtime configuration resolved from environment variables with safe loopback defaults.
 */
export class AppConfig {
  public readonly host: string;
  public readonly port: number;
  public readonly databaseUrl: string | undefined;
  public readonly sqlitePath: string;
  public readonly corsOrigins: readonly string[];
  public readonly jsonBodyLimit: string;
  public readonly environment: string;

  /**
   * Creates an immutable application configuration snapshot.
   *
   * @param env Source environment dictionary (defaults to `process.env`).
   */
  public constructor(env: Readonly<Record<string, string | undefined>> = process.env) {
    this.host = env.HOST?.trim() || '127.0.0.1';
    const parsedPort = Number(env.PORT ?? '3001');
    this.port = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 3001;
    const rawUrl = env.DATABASE_URL?.trim();
    this.databaseUrl = rawUrl && rawUrl.length > 0 ? rawUrl : undefined;
    this.sqlitePath = env.SQLITE_PATH?.trim() || 'studio.sqlite';
    const rawOrigins = env.CORS_ORIGINS?.trim();
    this.corsOrigins = rawOrigins
      ? rawOrigins.split(',').map((origin) => origin.trim()).filter((origin) => origin.length > 0)
      : ['http://localhost:5173', 'http://127.0.0.1:5173'];
    this.jsonBodyLimit = env.JSON_BODY_LIMIT?.trim() || '25mb';
    this.environment = env.NODE_ENV?.trim() || 'development';
  }
}

/**
 * System UTC clock implementation.
 */
export class SystemClock implements IClock {
  /**
   * @inheritdoc
   */
  public nowIso(): string {
    return new Date().toISOString();
  }
}

/**
 * Cryptographically random UUID v4 identifier generator.
 */
export class UuidGenerator implements IIdGenerator {
  /**
   * @inheritdoc
   */
  public nextId(): string {
    return randomUUID();
  }
}

/**
 * Structured JSON logger writing to stdout/stderr.
 */
export class StructuredLogger implements ILogger {
  /**
   * @inheritdoc
   */
  public info(message: string, context?: Readonly<Record<string, unknown>>): void {
    this.write('info', message, context);
  }

  /**
   * @inheritdoc
   */
  public warn(message: string, context?: Readonly<Record<string, unknown>>): void {
    this.write('warn', message, context);
  }

  /**
   * @inheritdoc
   */
  public error(message: string, context?: Readonly<Record<string, unknown>>): void {
    this.write('error', message, context);
  }

  /**
   * Formats and writes a single structured log line.
   */
  private write(level: 'info' | 'warn' | 'error', message: string, context?: Readonly<Record<string, unknown>>): void {
    const payload = {
      timestamp: new Date().toISOString(),
      level,
      message,
      ...(context ? { context } : {}),
    };
    const serialized = JSON.stringify(payload);
    if (level === 'error') {
      process.stderr.write(`${serialized}\n`);
    } else {
      process.stdout.write(`${serialized}\n`);
    }
  }
}
