import { SCOPE_CLASSES } from '../graph-domain-persistence-policy-helper';
import {
  isKnownScopeClass,
  parseScopeClassDeclarations,
  publicTableName,
  replayMigrationColumns,
} from './migration-replay.helper';

describe('migration replay edges', () => {
  it('ignores another schema, a missing table and a quoted rename', () => {
    expect(publicTableName('"Other"."Widget"')).toBeNull();
    expect(publicTableName('"public"."Kept"')).toBe('Kept');
    const tables = replayMigrationColumns([
      {
        name: 'b.sql',
        text: 'alter table missing add column extra text;',
      },
      {
        name: 'a.sql',
        text: `
          create table "Kept" (id uuid, old_name text);
          alter table "Kept" rename column old_name to new_name;
          alter table "Kept" drop column if exists absent;
          drop table if exists "Kept";
        `,
      },
    ]);
    expect(tables.has('Kept')).toBe(false);
  });
});

describe('migration replay table and scope-class declarations', () => {
  it('skips a create in another schema and an if-not-exists over an existing table', () => {
    const tables = replayMigrationColumns([
      {
        name: 'a.sql',
        text: `
          create table "Kept" (id uuid, name text);
          create table if not exists "Kept" (other text);
          create table "Other"."Widget" (id uuid);
        `,
      },
    ]);
    expect([...tables.keys()]).toEqual(['Kept']);
    expect(tables.get('Kept')).toEqual(['id', 'name']);
  });

  it('ignores a comment line in the block that is not a declaration', () => {
    const declarations = parseScopeClassDeclarations([
      {
        name: 'a.sql',
        text: [
          '-- Scope classes',
          '-- not a declaration line',
          '-- widgets TENANT owner: platform team',
          '',
        ].join('\n'),
      },
    ]);
    expect([...declarations.keys()]).toEqual(['widgets']);
    expect(declarations.get('widgets')).toMatchObject({
      declaredClass: 'TENANT',
      owner: 'platform team',
      file: 'a.sql',
    });
  });

  it('recognises only a catalogued scope class', () => {
    expect(isKnownScopeClass('NOT_A_SCOPE_CLASS')).toBe(false);
    expect(isKnownScopeClass(SCOPE_CLASSES[0])).toBe(true);
  });
});
