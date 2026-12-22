/**
 * Base class for all domain-level errors independent of HTTP or persistence frameworks.
 */
export class DomainError extends Error {
  public readonly code: string;

  /**
   * Creates a domain error with a stable machine-readable code.
   *
   * @param code Machine-readable error code.
   * @param message Human-readable error description.
   */
  public constructor(code: string, message: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}

/**
 * Raised when domain invariants or input contracts are violated.
 */
export class ValidationError extends DomainError {
  public readonly details: readonly string[];

  /**
   * Creates a validation error.
   *
   * @param message Summary of validation failure.
   * @param details Optional list of field-level validation issues.
   */
  public constructor(message: string, details: readonly string[] = []) {
    super('VALIDATION_ERROR', message);
    this.details = details;
  }
}

/**
 * Raised when a requested aggregate or entity does not exist.
 */
export class NotFoundError extends DomainError {
  /**
   * Creates a not-found error.
   *
   * @param entityName Logical entity name.
   * @param id Missing identifier.
   */
  public constructor(entityName: string, id: string) {
    super('NOT_FOUND', `${entityName} not found: ${id}`);
  }
}

/**
 * Raised when an operation conflicts with existing domain state (e.g., duplicate key).
 */
export class ConflictError extends DomainError {
  /**
   * Creates a conflict error.
   *
   * @param message Description of the conflict.
   */
  public constructor(message: string) {
    super('CONFLICT', message);
  }
}

/**
 * Raised when optimistic concurrency checks fail because the resource was modified concurrently.
 */
export class ConcurrencyError extends DomainError {
  /**
   * Creates a concurrency error.
   *
   * @param entityName Logical entity name.
   * @param id Entity identifier.
   * @param expectedVersion Version supplied by caller.
   * @param actualVersion Current version in storage.
   */
  public constructor(
    entityName: string,
    id: string,
    expectedVersion: number,
    actualVersion: number,
  ) {
    super(
      'CONCURRENCY_CONFLICT',
      `Concurrency conflict on ${entityName} (${id}): expected version ${expectedVersion}, actual version ${actualVersion}`,
    );
  }
}

/**
 * Raised when an infrastructure persistence failure occurs.
 */
export class PersistenceError extends DomainError {
  /**
   * Creates a persistence error.
   *
   * @param message Safe description of the persistence failure.
   */
  public constructor(message: string) {
    super('PERSISTENCE_ERROR', message);
  }
}
