import { ExecutionContext } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ApplicationProtectedFieldGuard } from './application-intake.controller';
import { ApplicationIntakeService } from './application-intake.service';
import { AuthCeremoniesSubmitApplicationDto } from './dto/auth-ceremonies-application.dto';
import {
  createIdentityDb,
  P1,
  SCH,
  snapshotFor,
} from './identity-ceremony-db.spec-helper';

// FR-005 / BP-APPLICATION-SUBMIT-001 through the real intake service, the real
// protected-field guard and the real DTO whitelist; only the database is faked.

const dto = {
  organization_id: SCH,
  intended_period: '2027-T1',
  applicant_given_name: 'Ama',
  applicant_family_name: 'Mensah',
  applicant_date_of_birth: '2016-03-01',
  contact_email: 'family@example.org',
  intent_id: 'intent-app-0001',
};
const build = () => {
  const h = createIdentityDb([
    { id: P1, tenant_id: '10000000-0000-4000-8000-0000000000a1' },
  ]);
  return { ...h, svc: new ApplicationIntakeService(h.prisma, h.authz) };
};
const submitter = () => snapshotFor(P1, ['application.submit']);
const guardOn = (body: unknown) =>
  new ApplicationProtectedFieldGuard().canActivate({
    switchToHttp: () => ({ getRequest: () => ({ body }) }),
  } as unknown as ExecutionContext);

describe('BP-APPLICATION-SUBMIT-001 FR-005', () => {
  it('BP-APPLICATION-SUBMIT-001 FR-005: interruption and a lost response replay one reference and create one application', async () => {
    const h = build();
    const s = await submitter();
    const a = await h.svc.submit(s, dto);
    const b = await h.svc.submit(s, dto);
    expect(b).toEqual(a);
    expect(h.db.intakes).toHaveLength(1);
  });

  it('BP-APPLICATION-SUBMIT-001 FR-005: the same intent with a different payload is refused, never a second application', async () => {
    const h = build();
    const s = await submitter();
    await h.svc.submit(s, dto);
    await expect(
      h.svc.submit(s, { ...dto, applicant_given_name: 'Kofi' }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(h.db.intakes).toHaveLength(1);
  });

  it('BP-APPLICATION-SUBMIT-001 FR-005: a duplicate contact creates its own visible application and the answer exposes nothing of the existing applicant', async () => {
    const h = build();
    const s = await submitter();
    const first = await h.svc.submit(s, dto);
    const second = await h.svc.submit(s, {
      ...dto,
      intent_id: 'intent-app-0002',
      contact_email: ' Family@Example.org ',
    });
    expect(Object.keys(second).sort()).toEqual(Object.keys(first).sort());
    expect(second).toEqual({ received: true, reference: expect.any(String) });
    expect(second.reference).not.toBe(first.reference);
    expect(JSON.stringify(second)).not.toContain(first.reference);
    expect(h.db.intakes.map((i) => i.dup)).toEqual([false, true]);
  });

  it('BP-APPLICATION-SUBMIT-001 FR-005: the same contact in a different school is not a duplicate (scoped review)', async () => {
    const h = build();
    await h.svc.submit(await submitter(), dto);
    const other = '20000000-0000-4000-8000-0000000000fe';
    await h.svc.submit(
      await snapshotFor(P1, ['application.submit'], { leaf: other }),
      { ...dto, organization_id: other, intent_id: 'intent-app-0003' },
    );
    expect(h.db.intakes.map((i) => i.dup)).toEqual([false, false]);
  });

  it('BP-APPLICATION-SUBMIT-001 FR-005: a saved prospective contact creates no principal, guardian, payer or membership', async () => {
    const h = build();
    await h.svc.submit(await submitter(), dto);
    expect(h.db.otherSql.join(' ')).not.toMatch(
      /users|guardian|payer|member|identity_links|user_roles/i,
    );
    expect(h.db.links).toHaveLength(0);
  });

  it('BP-APPLICATION-SUBMIT-001 FR-005: without the exact capability for the exact school nothing is stored', async () => {
    const h = build();
    await expect(
      h.svc.submit(await snapshotFor(P1, []), dto),
    ).rejects.toMatchObject({ response: { code: 'AUTH.CAPABILITY.DENIED' } });
    await expect(
      h.svc.submit(
        await snapshotFor(P1, ['application.submit'], { leaf: null }),
        dto,
      ),
    ).rejects.toMatchObject({ response: { code: 'AUTH.CAPABILITY.DENIED' } });
    expect(h.db.intakes).toHaveLength(0);
  });

  it.each(['religion', 'health', 'ethnicity', 'family_income', 'photograph'])(
    'BP-APPLICATION-SUBMIT-001 FR-005: protected field %s is refused at any depth',
    (field) => {
      expect(() =>
        guardOn({ ...dto, details: { nested: [{ [field]: 'x' }] } }),
      ).toThrow(
        expect.objectContaining({ code: 'APPLICATION.FIELD.PROTECTED' }),
      );
    },
  );

  it('BP-APPLICATION-SUBMIT-001 FR-005: the minimum-data body passes the guard and the DTO; unknown and file fields reject safely', () => {
    expect(guardOn(dto)).toBe(true);
    const check = (body: object) =>
      validateSync(plainToInstance(AuthCeremoniesSubmitApplicationDto, body), {
        whitelist: true,
        forbidNonWhitelisted: true,
      }).map((e) => e.property);
    expect(check(dto)).toEqual([]);
    expect(check({ ...dto, attachment_ids: ['x'] })).toContain(
      'attachment_ids',
    );
    expect(check({ ...dto, files: [{ name: 'a.exe' }] })).toContain('files');
    expect(check({ ...dto, surprise: 1 })).toContain('surprise');
  });
});
