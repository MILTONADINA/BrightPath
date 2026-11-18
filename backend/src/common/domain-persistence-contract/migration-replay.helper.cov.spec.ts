import {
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
