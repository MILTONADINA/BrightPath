/**
 * INV-AUTHZ-614: the fee forms' pick lists, through the real route and guard
 * chain over the grant store. Only the sign-in guard and the picked tables are
 * doubled.
 */
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  grantStoreFake,
  OUTSIDER,
  SCHOOL_A,
  SCHOOL_B,
  seedGrant,
  STAFF,
  TENANT_A,
} from '../../auth/role-grants/role-grants.spec-helper';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../../release-authority/release-admission-set.provider';
import { EMPTY_RELEASE_ADMISSION } from '../../release-authority/staging-boot-policy.loader';
import { buildFinanceReleaseAdmission } from '../applicability/finance-collection-release-admission.helper';
import { FinanceCollectionCapabilityService } from '../finance-collection-capability.service';
import { FinanceFeeChoiceController } from './finance-fee-choice.controller';
import { FinanceFeeChoiceService } from './finance-fee-choice.service';

const YEAR = '77777777-7777-4777-8777-777777777777';
const REQUIREMENTS = ['BP-FEE-ITEM-001'];
const SIGNED_CELLS = Object.fromEntries(
  REQUIREMENTS.map((id) => [
    id,
    Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [
        String(i + 1).padStart(3, '0'),
        'APPLIES',
      ]),
    ),
  ]),
);
/** A person who carries finance labels in the session and holds no grant. */
const LABEL_ONLY = { 'x-label': 'finance_preparer' };
const LISTS: ReadonlyArray<[string, string, string]> = [
  ['academic-years', 'academic_years', ''],
  ['terms', 'terms', `&academic_year_id=${YEAR}`],
  ['grade-levels', 'grade_levels', ''],
  ['fee-structures', 'fee_structures', `&academic_year_id=${YEAR}`],
];

describe('INV-AUTHZ-614 fee form pick lists', () => {
  let app: INestApplication;
  const reads: Record<string, jest.Mock> = {};
  const row = { id: YEAR, name: 'One' };

  beforeAll(async () => {
    const grants = grantStoreFake();
    seedGrant(grants, { principal_id: STAFF, role: 'finance_preparer' });
    for (const [, table] of LISTS)
      reads[table] = jest.fn(async () => [{ ...row }]);
    const prisma = Object.assign(
      grants,
      Object.fromEntries(
        Object.entries(reads).map(([table, findMany]) => [table, { findMany }]),
      ),
    );
    const moduleRef = await Test.createTestingModule({
      controllers: [FinanceFeeChoiceController],
      providers: [
        FinanceFeeChoiceService,
        FinanceCollectionCapabilityService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: RELEASE_ADMISSION_SET,
          useValue: {
            ...EMPTY_RELEASE_ADMISSION,
            finance: buildFinanceReleaseAdmission(REQUIREMENTS, SIGNED_CELLS),
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest<{
            headers: Record<string, string | undefined>;
            user?: object;
          }>();
          req.user = {
            sub: req.headers['x-actor'],
            tenant_id: req.headers['x-tenant'] ?? TENANT_A,
            ...(req.headers['x-support'] ? { actorSub: OUTSIDER } : {}),
            ...(req.headers['x-label']
              ? {
                  role: req.headers['x-label'],
                  roles: [req.headers['x-label']],
                }
              : {}),
          };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (path: string, actor: string, headers: object = {}) =>
    request(app.getHttpServer())
      .get(`/finance/fee-choices/${path}`)
      .set({ 'x-actor': actor, ...headers });

  it.each(LISTS)(
    '%s admits the grant holder for its school only, id and name',
    async (list, table, extra) => {
      const url = `${list}?organization_id=${SCHOOL_A}${extra}`;
      const read = reads[table];
      read.mockClear();
      for (const refused of [
        await get(url, OUTSIDER),
        await get(url, OUTSIDER, LABEL_ONLY),
        await get(url, STAFF, { 'x-tenant': SCHOOL_B }),
        await get(url, STAFF, { 'x-support': '1' }),
        await get(`${list}?organization_id=${SCHOOL_B}${extra}`, STAFF),
      ])
        expect(refused.status).toBe(403);
      expect(read).not.toHaveBeenCalled();
      const admitted = await get(url, STAFF);
      expect(admitted.status).toBe(200);
      expect(admitted.body).toEqual({
        data: [row],
        next_cursor: null,
        complete: true,
        pagination: 'LIVE_KEYSET',
      });
      const [args] = read.mock.calls[0] as [
        { where: { tenant_id: string }; take: number; select: object },
      ];
      expect(args.where.tenant_id).toBe(TENANT_A);
      expect(args.take).toBe(101);
      expect(args.select).toEqual({ id: true, name: true });
    },
  );

  it('lists only the schools the grant names, and none to a label', async () => {
    expect((await get('schools', OUTSIDER, LABEL_ONLY)).status).toBe(403);
    expect((await get('schools', OUTSIDER)).status).toBe(403);
    const admitted = await get('schools', STAFF);
    expect(admitted.status).toBe(200);
    const { data } = admitted.body as { data: { id: string }[] };
    expect(data.map((school) => school.id)).toEqual([SCHOOL_A]);
  });

  it('refuses more than 100 a page and an unknown field', async () => {
    const url = `grade-levels?organization_id=${SCHOOL_A}`;
    expect((await get(`${url}&limit=101`, STAFF)).status).toBe(400);
    expect((await get(`${url}&page=2`, STAFF)).status).toBe(400);
  });
});
