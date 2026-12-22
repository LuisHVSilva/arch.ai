import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_ROOT = resolve(__dirname, '../src');

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (entry.endsWith('.ts')) {
      results.push(full);
    }
  }
  return results;
}

function extractImports(content: string): string[] {
  const matches = content.matchAll(/(?:import|export)\s+(?:type\s+)?[\s\S]*?from\s+['"]([^'"]+)['"]/g);
  return Array.from(matches, (m) => m[1] ?? '');
}

describe('Architecture dependency rules', () => {
  const files = collectTsFiles(SRC_ROOT);

  it('prevents domain layer from importing frameworks, ORM, DI, infrastructure, or presentation', () => {
    const forbidden = [
      'express',
      'sequelize',
      'sqlite3',
      'tsyringe',
      'reflect-metadata',
      'cors',
      'supertest',
    ];
    const domainFiles = files.filter((f) => f.includes(`${join('src', 'shared', 'domain')}`) || f.includes(`${join('', 'domain', '')}`));
    expect(domainFiles.length).toBeGreaterThan(0);

    for (const file of domainFiles) {
      const imports = extractImports(readFileSync(file, 'utf8'));
      for (const spec of imports) {
        expect(forbidden, `${file} must not import "${spec}"`).not.toContain(spec);
        expect(spec, `${file} must not import infrastructure`).not.toMatch(/\/infrastructure(\/|$)/);
        expect(spec, `${file} must not import presentation`).not.toMatch(/\/presentation(\/|$)/);
      }
    }
  });

  it('prevents application layer from importing HTTP, ORM, SQLite, or concrete infrastructure', () => {
    const forbidden = ['express', 'sequelize', 'sqlite3', 'cors'];
    const appFiles = files.filter((f) => f.includes(`${join('', 'application', '')}`));
    expect(appFiles.length).toBeGreaterThan(0);

    for (const file of appFiles) {
      const imports = extractImports(readFileSync(file, 'utf8'));
      for (const spec of imports) {
        expect(forbidden, `${file} must not import "${spec}"`).not.toContain(spec);
        expect(spec, `${file} must not import infrastructure`).not.toMatch(/\/infrastructure(\/|$)/);
        expect(spec, `${file} must not import presentation`).not.toMatch(/\/presentation(\/|$)/);
      }
    }
  });
});
