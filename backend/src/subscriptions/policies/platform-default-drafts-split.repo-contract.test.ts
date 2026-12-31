/**
 * J201: the split of the platform default draft into its own table, over dev's
 * migration chain, on an empty and on a filled draft table, applied twice.
 */
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

jest.setTimeout(600_000);

const run = (mode: 'empty' | 'filled') => {
  const output = execFileSync(
    process.execPath,
    [
      resolve(__dirname, 'platform-default-drafts-split.pglite-runner.cjs'),
      mode,
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  );
  return JSON.parse(output.trim().split('\n').pop() as string) as unknown;
};

const shape = {
  nullable: [{ is_nullable: 'NO' }],
  serviceDelete: [{ d: false, s: false }],
  truncateRefused: true,
};

describe('platform default subscription policy drafts split', () => {
  it('gives the reviewed shape on an empty table', () => {
    expect(run('empty')).toEqual({
      ...shape,
      school: [],
      platform: [],
      editRefused: null,
      inserts: null,
    });
  });

  it('moves platform rows with their publication and keeps school rows', () => {
    expect(run('filled')).toEqual({
      ...shape,
      school: [{ reason: 'school' }],
      platform: [
        {
          reason: 'platform',
          published_policy_id: '66666666-6666-4666-8666-666666666666',
        },
      ],
      editRefused: true,
      inserts: {
        platformPublished: true,
        schoolPublished: true,
        platformNew: false,
      },
    });
  });
});
