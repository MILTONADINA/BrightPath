import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { ModuleKind, transpileModule } from 'typescript';

type RegisteredCase = {
  name: string;
  run: () => void | Promise<void>;
  timeout?: number;
};

// Evaluate actual registration without a database or a nested Jest process.
// Imports are inert: none of the persistence callbacks may run at collection.
const compiled = transpileModule(
  readFileSync(
    join(__dirname, 'conduct-authority-race.postgres.integration.spec.ts'),
    'utf8',
  ),
  { compilerOptions: { module: ModuleKind.CommonJS } },
).outputText;

function collect(databaseUrl: string | undefined) {
  const cases: RegisteredCase[] = [];
  const register = (
    name: string,
    run: RegisteredCase['run'],
    timeout?: number,
  ) => {
    cases.push({ name, run, timeout });
  };
  const each = (values: string[]) => {
    return (
      name: string,
      run: (value: string) => Promise<void>,
      timeout?: number,
    ) => {
      for (const value of values)
        register(name.replace('%s', value), () => run(value), timeout);
    };
  };
  const imports = jest.fn(() => ({}));
  runInNewContext(compiled, {
    exports: {},
    require: imports,
    process: {
      env: {
        CONDUCT_TEST_DATABASE_URL: databaseUrl,
        DATABASE_URL: 'postgresql://localhost/bp_job_conduct_ambient',
        DIRECT_URL: 'postgresql://localhost/bp_job_conduct_ambient',
      },
    },
    URL,
    expect,
    describe: (_name: string, suite: () => void) => suite(),
    it: Object.assign(register, { each }),
  });
  return cases;
}

const raceNames = [
  'conduct_safety_authority',
  'conduct_retention_operator',
].map(
  (capability) =>
    `real PostgreSQL independent connections serialize revoke/reinstate for ${capability} and retain both events`,
);

describe('Conduct PostgreSQL case registration', () => {
  it.each([undefined, ''])(
    'absent dedicated URL (%s) runs only admission',
    (url) => {
      const cases = collect(url);
      expect(cases.map((item) => item.name)).toEqual([
        'does not run races without CONDUCT_TEST_DATABASE_URL; refuses ambient fallback',
      ]);
      expect(cases[0].run()).toBeUndefined();
    },
  );

  it.each(['localhost', '127.0.0.1', '[::1]'])(
    'dedicated URL on %s registers both real-database cases, not admission',
    (host) => {
      const cases = collect(`postgresql://${host}/bp_job_conduct_proof`);
      expect(cases.map((item) => item.name)).toEqual(raceNames);
      expect(cases.map((item) => item.timeout)).toEqual([60_000, 60_000]);
    },
  );

  it.each([
    'postgresql://example.invalid/bp_job_conduct_proof',
    'postgresql://localhost/not_a_job_database',
  ])(
    'a supplied unsafe URL refuses before any database import is used: %s',
    async (url) => {
      const cases = collect(url);
      expect(cases.map((item) => item.name)).toEqual(raceNames);
      for (const item of cases)
        await expect(item.run()).rejects.toThrow(
          'Refusing a non-local or non-job Conduct database',
        );
    },
  );
});
