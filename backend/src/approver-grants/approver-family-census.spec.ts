import { join, resolve } from 'node:path';
import {
  censusFamilies,
  productionSources,
} from './approver-family-census.spec-helper';
import { NamedApproverService } from './named-approver.service';
import { PERSON, SCHOOL, TENANT, world } from './approver-grants.spec-helper';

const SRC = resolve(__dirname, '..');
const PLANTED = '/planted/src';

/** Planted modules, in the shapes the consuming branches use. */
function planted(files: Record<string, string>) {
  return censusFamilies(
    PLANTED,
    new Map(
      Object.entries({
        'port.ts': `export interface Port {
          isNamedApprover(school: string, family: string, person: string): Promise<boolean>;
        }`,
        ...files,
      }).map(([name, text]) => [join(PLANTED, name), text]),
    ),
  );
}
const module_ = (body: string) => ({
  'module.ts': `import type { Port } from './port';
  export function ask(port: Port, school: string, person: string) {
    ${body}
  }`,
});

describe('census of the families asked for (FR-029)', () => {
  it('fails on an unlisted literal', () => {
    expect(
      planted(
        module_(
          "return port.isNamedApprover(school, 'academic_programme', person);",
        ),
      ).failures,
    ).toEqual(["module.ts:3 unlisted 'academic_programme'"]);
  });

  it('fails on an unlisted constant, imported from another file', () => {
    expect(
      planted({
        'names.ts': "export const FAMILY = 'subject_catalogue';",
        'module.ts': `import type { Port } from './port';
        import { FAMILY } from './names';
        export const ask = (port: Port) => port.isNamedApprover('s', FAMILY, 'p');`,
      }).failures,
    ).toEqual(["module.ts:3 unlisted 'subject_catalogue'"]);
  });

  it('fails on a family it cannot resolve to a string', () => {
    expect(
      planted(
        module_(
          'const family: string = person; return port.isNamedApprover(school, family, person);',
        ),
      ).failures,
    ).toEqual(['module.ts:3 cannot be resolved']);
  });

  it('fails on an unlisted member of a union, a template and an object', () => {
    expect(
      planted({
        'module.ts': `import type { Port } from './port';
        declare function requireSchoolNamedApprover(input: { family: string }): void;
        declare function requireNamedApprover(port: Port, school: string, family: string): void;
        export function ask(port: Port, kind: 'workload' | 'browse', yes: boolean) {
          void port.isNamedApprover('s', yes ? 'quiz.policy' : 'quiz.rules', 'p');
          requireSchoolNamedApprover({ family: \`tertiary.policy.\${kind}\` });
          requireNamedApprover(port, 's', 'report_cards');
        }`,
      }).failures,
    ).toEqual([
      "module.ts:5 unlisted 'quiz.rules'",
      "module.ts:6 unlisted 'tertiary.policy.browse'",
      "module.ts:6 unlisted 'tertiary.policy.workload'",
      "module.ts:7 unlisted 'report_cards'",
    ]);
  });

  it("reads a service's decision, a scope variable and a shorthand family", () => {
    expect(
      planted({
        'module.ts': `declare const named: { decision(a: string, b: string, c: string): void };
        declare function requireSchoolNamedApprover(input: { family: string }): void;
        const scope = { family: 'report_cards' as const };
        const family = 'evidence_holds';
        named.decision('s', 'transcripts', 'p');
        requireSchoolNamedApprover(scope);
        requireSchoolNamedApprover({ family });`,
      }).failures,
    ).toEqual([
      "module.ts:5 unlisted 'transcripts'",
      "module.ts:6 unlisted 'report_cards'",
      "module.ts:7 unlisted 'evidence_holds'",
    ]);
  });

  it('passes listed literals, constants and the ApproverFamily type', () => {
    const list = join(SRC, 'approver-grants/approver-families');
    expect(
      planted({
        'module.ts': `import type { Port } from './port';
        import type { ApproverFamily } from '${'../'.repeat(3)}${list.slice(1)}';
        const FAMILY = 'quiz.policy';
        const NAMES = { supplier: 'FINANCE_SUPPLIER' } as const;
        export function ask(port: Port, family: ApproverFamily) {
          void port.isNamedApprover('s', 'evidence_hold', 'p');
          void port.isNamedApprover('s', FAMILY, 'p');
          void port.isNamedApprover('s', NAMES.supplier, 'p');
          void port.isNamedApprover('s', family, 'p');
        }`,
      }),
    ).toEqual({ asks: 4, failures: [] });
  });

  it('reads the production sources of backend/src and finds no failure', () => {
    const sources = productionSources(SRC);
    expect(sources.size).toBeGreaterThan(1000);
    expect(
      sources.has(join(SRC, 'approver-grants/named-approver.service.ts')),
    ).toBe(false);
    expect(censusFamilies(SRC, sources).failures).toEqual([]);
  });

  it('the adapter itself refuses an unlisted family before any read', async () => {
    const w = world();
    const check = new NamedApproverService(w.prisma, {
      user: { tenant_id: TENANT },
    });
    await expect(
      check.isNamedApprover(SCHOOL, 'academic_programme', PERSON),
    ).rejects.toMatchObject({
      response: { code: 'APPROVER_FAMILY_UNKNOWN' },
    });
    expect(w.db.$queryRaw).not.toHaveBeenCalled();
    expect(w.db.organizations.findFirst).not.toHaveBeenCalled();
    expect(w.db.profiles.findFirst).not.toHaveBeenCalled();
  });
});
