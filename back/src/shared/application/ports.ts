/**
 * Opaque transaction handle carried through Unit of Work callbacks without leaking ORM types.
 */
export interface ITransactionContext {
  readonly transactionId: string;
}

/**
 * Coordinates atomic persistence operations across multiple repositories.
 */
export interface IUnitOfWork {
  /**
   * Executes the given work inside a database transaction, committing on success and rolling back on error.
   *
   * @param work Async callback receiving an opaque transaction context.
   * @returns Result returned by the callback.
   */
  runInTransaction<T>(work: (context: ITransactionContext) => Promise<T>): Promise<T>;
}

/**
 * Abstract clock port for deterministic timestamps in tests and domain use cases.
 */
export interface IClock {
  /**
   * Returns the current UTC timestamp in ISO 8601 format.
   */
  nowIso(): string;
}

/**
 * Abstract identifier generator port.
 */
export interface IIdGenerator {
  /**
   * Generates a new unique identifier string.
   */
  nextId(): string;
}

/**
 * Structured logging port independent of concrete console or transport libraries.
 */
export interface ILogger {
  /**
   * Logs an informational message with optional structured metadata.
   */
  info(message: string, context?: Readonly<Record<string, unknown>>): void;

  /**
   * Logs a warning message with optional structured metadata.
   */
  warn(message: string, context?: Readonly<Record<string, unknown>>): void;

  /**
   * Logs an error message with optional structured metadata.
   */
  error(message: string, context?: Readonly<Record<string, unknown>>): void;
}
