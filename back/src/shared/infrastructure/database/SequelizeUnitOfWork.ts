import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { Sequelize, Transaction } from 'sequelize';
import type { ITransactionContext, IUnitOfWork } from '../../application/ports';

/**
 * Internal Sequelize transaction carrier keyed by opaque transaction identifier,
 * plus async-local propagation so nested Unit of Work calls join the active transaction safely.
 */
export class SequelizeTransactionRegistry {
  private static readonly activeTransactions = new Map<string, Transaction>();
  private static readonly storage = new AsyncLocalStorage<ITransactionContext>();

  /**
   * Returns the currently active async-local transaction context, if any.
   */
  public static current(): ITransactionContext | undefined {
    return this.storage.getStore();
  }

  /**
   * Registers an active Sequelize transaction and runs the callback inside its async context.
   */
  public static async runWith<T>(
    transaction: Transaction,
    work: (context: ITransactionContext) => Promise<T>,
  ): Promise<T> {
    const context: ITransactionContext = { transactionId: randomUUID() };
    this.activeTransactions.set(context.transactionId, transaction);
    try {
      return await this.storage.run(context, () => work(context));
    } finally {
      this.activeTransactions.delete(context.transactionId);
    }
  }

  /**
   * Resolves the Sequelize transaction associated with an explicit or ambient context.
   */
  public static resolve(context?: ITransactionContext): Transaction | undefined {
    const effective = context ?? this.storage.getStore();
    if (!effective) {
      return undefined;
    }
    return this.activeTransactions.get(effective.transactionId);
  }
}

/**
 * Re-entrant Sequelize implementation of the Unit of Work port.
 * Nested calls join the active transaction instead of starting a conflicting SQLite transaction.
 */
export class SequelizeUnitOfWork implements IUnitOfWork {
  /**
   * Creates a Unit of Work backed by a Sequelize connection.
   *
   * @param sequelize Active Sequelize instance.
   */
  public constructor(private readonly sequelize: Sequelize) {}

  /**
   * @inheritdoc
   */
  public async runInTransaction<T>(work: (context: ITransactionContext) => Promise<T>): Promise<T> {
    const existing = SequelizeTransactionRegistry.current();
    if (existing) {
      return work(existing);
    }
    return this.sequelize.transaction(async (transaction: Transaction) => {
      return SequelizeTransactionRegistry.runWith(transaction, work);
    });
  }
}
