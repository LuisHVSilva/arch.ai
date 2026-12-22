import type { DatabaseColumnProps, DatabaseTableProps } from './entities';

export type SqlDialect = 'sqlite' | 'postgresql';

/**
 * Generates portable SQL DDL scripts from ERD DatabaseTable models for SQLite and PostgreSQL.
 */
export class SqlDdlExporter {
  /**
   * Exports all tables in a project as a single executable DDL script.
   *
   * @param tables Relational table definitions.
   * @param dialect Target SQL dialect.
   * @returns SQL DDL text.
   */
  public static export(tables: readonly DatabaseTableProps[], dialect: SqlDialect): string {
    const header = [
      `-- Architecture Studio SQL DDL Export`,
      `-- Dialect: ${dialect.toUpperCase()}`,
      `-- Generated at: ${new Date().toISOString()}`,
      '',
    ];
    if (dialect === 'sqlite') {
      header.push('PRAGMA foreign_keys = ON;', '');
    }

    const statements: string[] = [];
    const indexStatements: string[] = [];

    for (const table of tables) {
      const tableRef = this.quoteTable(table, dialect);
      const lines: string[] = [];
      const pkCols = table.columns.filter((c) => c.isPrimaryKey).map((c) => c.columnName);
      const compositePk = pkCols.length > 1;

      for (const col of [...table.columns].sort((a, b) => a.sortOrder - b.sortOrder)) {
        lines.push(`  ${this.formatColumn(col, dialect, !compositePk)}`);
      }

      if (compositePk) {
        lines.push(`  PRIMARY KEY (${pkCols.map((c) => this.quote(c, dialect)).join(', ')})`);
      }

      for (const col of table.columns) {
        if (col.referencesTable && col.referencesColumn) {
          lines.push(
            `  FOREIGN KEY (${this.quote(col.columnName, dialect)}) REFERENCES ${this.quote(col.referencesTable, dialect)}(${this.quote(col.referencesColumn, dialect)})`,
          );
        }
      }

      for (const constraint of table.constraints) {
        if (constraint.constraintType === 'UNIQUE' && constraint.columns.length > 0) {
          lines.push(
            `  CONSTRAINT ${this.quote(constraint.constraintName, dialect)} UNIQUE (${constraint.columns.map((c) => this.quote(c, dialect)).join(', ')})`,
          );
        } else if (
          constraint.constraintType === 'CHECK' &&
          constraint.expression &&
          constraint.expression.trim().length > 0
        ) {
          lines.push(
            `  CONSTRAINT ${this.quote(constraint.constraintName, dialect)} CHECK (${constraint.expression})`,
          );
        } else if (constraint.constraintType === 'INDEX' && constraint.columns.length > 0) {
          indexStatements.push(
            `CREATE INDEX ${this.quote(constraint.constraintName, dialect)} ON ${tableRef} (${constraint.columns.map((c) => this.quote(c, dialect)).join(', ')});`,
          );
        }
      }

      statements.push(`CREATE TABLE ${tableRef} (\n${lines.join(',\n')}\n);`);
    }

    return [...header, ...statements.map((s) => `${s}\n`), ...indexStatements].join('\n');
  }

  private static formatColumn(
    col: DatabaseColumnProps,
    dialect: SqlDialect,
    inlinePk: boolean,
  ): string {
    const parts = [this.quote(col.columnName, dialect), this.mapType(col.dataType, dialect)];
    if (inlinePk && col.isPrimaryKey) {
      parts.push('PRIMARY KEY');
    }
    if (!col.isNullable && !col.isPrimaryKey) {
      parts.push('NOT NULL');
    }
    if (col.isUnique && !col.isPrimaryKey) {
      parts.push('UNIQUE');
    }
    if (col.defaultValue !== null && col.defaultValue.trim().length > 0) {
      parts.push(`DEFAULT ${col.defaultValue}`);
    }
    return parts.join(' ');
  }

  private static mapType(dataType: string, dialect: SqlDialect): string {
    const upper = dataType.trim().toUpperCase();
    if (dialect === 'sqlite') {
      if (upper === 'UUID' || upper.startsWith('VARCHAR') || upper === 'TIMESTAMPTZ') {
        return 'TEXT';
      }
      if (upper === 'BIGINT' || upper === 'SERIAL' || upper === 'BOOLEAN') {
        return 'INTEGER';
      }
      if (upper === 'DOUBLE PRECISION' || upper === 'DECIMAL') {
        return 'REAL';
      }
    }
    return dataType;
  }

  private static quoteTable(table: DatabaseTableProps, dialect: SqlDialect): string {
    if (dialect === 'postgresql' && table.schemaName && table.schemaName !== 'public') {
      return `${this.quote(table.schemaName, dialect)}.${this.quote(table.tableName, dialect)}`;
    }
    return this.quote(table.tableName, dialect);
  }

  private static quote(identifier: string, dialect: SqlDialect): string {
    const clean = identifier.replace(/"/g, '').replace(/`/g, '');
    return dialect === 'postgresql' ? `"${clean}"` : `"${clean}"`;
  }
}
