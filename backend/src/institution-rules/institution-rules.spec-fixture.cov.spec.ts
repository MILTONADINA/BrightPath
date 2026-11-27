import { Prisma } from '@prisma/client';
import {
  buildRules,
  ctx,
  expectCode,
  SCHOOL,
  TENANT,
  UNIVERSITY_PROGRAMME,
} from './institution-rules.spec-fixture';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

describe('institution rules spec fixture branches', () => {
  it('matches lt, gt and in, sorts by id, and answers both programme lookups', async () => {
    const rules = buildRules();
    const table = rules.tables.accreditor_vocabulary_versions;
    table.push(
      { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', version_no: 2, tag: 'b' },
      { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', version_no: 1, tag: 'a' },
    );
    const client = rules.prisma as unknown as {
      accreditor_vocabulary_versions: {
        findMany: (args: unknown) => Promise<Array<{ id: string }>>;
      };
      programs: { findFirst: (args: unknown) => Promise<unknown> };
      academic_programs: {
        findFirst: (args: unknown) => Promise<{ id: string } | null>;
      };
    };
    const sorted = await client.accreditor_vocabulary_versions.findMany({
      where: {
        version_no: { gt: 0, lt: 3 },
        id: {
          in: [
            'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
            'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
          ],
        },
      },
      orderBy: { id: 'asc' },
    });
    expect(sorted.map((row) => row.id)[0]).toBe(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    );
    await expect(
      client.programs.findFirst({
        where: { tenant_id: 'nope', organization_id: SCHOOL, id: 'nope' },
      }),
    ).resolves.toBeNull();
    await expect(
      client.academic_programs.findFirst({
        where: {
          tenant_id: TENANT,
          id: UNIVERSITY_PROGRAMME,
          academic_departments: { faculties: { organization_id: SCHOOL } },
        },
      }),
    ).resolves.toEqual({ id: UNIVERSITY_PROGRAMME });
    await expect(
      client.academic_programs.findFirst({
        where: {
          tenant_id: TENANT,
          id: 'missing',
          academic_departments: { faculties: { organization_id: SCHOOL } },
        },
      }),
    ).resolves.toBeNull();
  });

  it('rolls a failed transaction back and expectCode reads the refusal', async () => {
    const rules = buildRules();
    const before = rules.tables.audit_logs.length;
    await expect(
      rules.prisma.$transaction(async () => {
        await rules.prisma.audit_logs.create({ data: { action: 'x' } });
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(rules.tables.audit_logs).toHaveLength(before);
    await expectCode(
      Promise.reject(
        new DomainException(ErrorCode.INSTITUTION_RULE_INCOMPLETE, 'missing', {
          missing: ['x'],
        }),
      ),
      ErrorCode.INSTITUTION_RULE_INCOMPLETE,
      422,
    );
    await rules.prisma.accreditor_vocabulary_versions.create({
      data: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        accreditor_id: 'acc',
        version_no: 1,
        intent_id: 'idem-test-1',
      },
    });
    await expect(
      rules.prisma.accreditor_vocabulary_versions.create({
        data: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          accreditor_id: 'acc',
          version_no: 1,
          intent_id: 'idem-test-2',
        },
      }),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
  });

  it('lists vocabulary and regulator pages past the first cursor', async () => {
    const rules = buildRules();
    const dto = {
      organization_id: SCHOOL,
      intent_id: '10000000-0000-4000-8000-0000000000a1',
      base_version_no: 0,
      source_document_ref: 'src',
      accreditor_name: 'A',
      competencies: [{ code: 'C1', title: 'Weld', status: 'active' as const }],
      result_terms: [
        { term: 'achieved', label: 'Achieved' },
        { term: 'not_achieved', label: 'Not' },
      ],
    };
    await rules.vocabulary.appendVersion(
      ctx,
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      dto,
    );
    await rules.vocabulary.appendVersion(
      ctx,
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      {
        ...dto,
        intent_id: '10000000-0000-4000-8000-0000000000a2',
        base_version_no: 1,
      },
    );
    const first = await rules.vocabulary.listForAccreditor(
      ctx,
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      {
        organization_id: SCHOOL,
        limit: 1,
      },
    );
    expect(first.next_cursor).toBe('2');
    const older = await rules.vocabulary.listForAccreditor(
      ctx,
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      {
        organization_id: SCHOOL,
        cursor: '2',
      },
    );
    expect(older.items.map((item) => item.version_no)).toEqual([1]);
    const all = await rules.vocabulary.listAll(ctx, {
      organization_id: SCHOOL,
      limit: 1,
    });
    expect(all.next_cursor).toEqual(expect.any(String));
    const rest = await rules.vocabulary.listAll(ctx, {
      organization_id: SCHOOL,
      cursor: all.next_cursor ?? undefined,
    });
    expect(rest.items.length).toBeGreaterThan(0);

    const reg = {
      organization_id: SCHOOL,
      intent_id: '10000000-0000-4000-8000-0000000000b1',
      base_version_no: 0,
      regulator_name: 'Reg',
      jurisdiction_country: 'KE',
      effective_from: '2026-01-01',
      source_document_ref: 'src',
    };
    await rules.regulator.appendVersion(
      ctx,
      'cccccccc-cccc-4ccc-8ccc-ccccccccccc1',
      reg,
    );
    await rules.regulator.appendVersion(
      ctx,
      'cccccccc-cccc-4ccc-8ccc-ccccccccccc2',
      {
        ...reg,
        intent_id: '10000000-0000-4000-8000-0000000000b2',
      },
    );
    const page = await rules.regulator.listAll(ctx, {
      organization_id: SCHOOL,
      limit: 1,
    });
    expect(page.next_cursor).toEqual(expect.any(String));
    const next = await rules.regulator.listAll(ctx, {
      organization_id: SCHOOL,
      cursor: page.next_cursor ?? undefined,
    });
    expect(next.items).toHaveLength(1);
  });
});
