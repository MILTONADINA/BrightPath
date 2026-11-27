import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { classifyIctTicketEscalation } from '../tickets/ict-ticket-escalation.helper';
import { IctSupportCreateTicketDto } from './create-ticket.dto';

async function errorsFor(payload: Record<string, unknown>) {
  const dto = plainToInstance(IctSupportCreateTicketDto, payload);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((e) => e.property);
}

const validBase = {
  intent_id: '6f1c2a34-5b6d-4e7f-8a9b-0c1d2e3f4a5b',
  title: 'Projector not working',
  category: 'hardware',
  priority: 'normal',
};

describe('IctSupportCreateTicketDto', () => {
  it('accepts a minimal valid ticket', async () => {
    expect(await errorsFor(validBase)).toEqual([]);
  });

  it('rejects a title over 120 and a description over 4000', async () => {
    expect(await errorsFor({ ...validBase, title: 'x'.repeat(121) })).toContain(
      'title',
    );
    expect(
      await errorsFor({ ...validBase, description: 'x'.repeat(4001) }),
    ).toContain('description');
  });

  it('rejects a category outside the closed vocabulary', async () => {
    expect(
      await errorsFor({ ...validBase, category: 'identity_recovery' }),
    ).toContain('category');
  });

  it('rejects a client-supplied requester, school or status', async () => {
    const errors = await errorsFor({
      ...validBase,
      requested_by: 'x',
      organization_id: 'y',
      status: 'closed',
    });
    expect(errors).toEqual(
      expect.arrayContaining(['requested_by', 'organization_id', 'status']),
    );
  });
});

describe('IctSupport D3 server primitive BP-ICT-SUPPORT-TICKET-AC-001 a ticket cannot escalate to identity recovery, impersonation or production access', () => {
  it('has no field that could route a ticket into recovery, impersonation or production', async () => {
    for (const field of [
      'impersonate_user_id',
      'reset_password_for',
      'deploy_target',
      'act_as',
    ]) {
      expect(await errorsFor({ ...validBase, [field]: 'x' })).toContain(field);
    }
  });
});

describe('IctSupport D4 joined journey BP-ICT-SUPPORT-TICKET-AC-001 a ticket cannot escalate to identity recovery, impersonation or production access', () => {
  it('an escalation-shaped request validates as an ordinary incident and is classified, not routed', async () => {
    const payload = {
      ...validBase,
      title: 'Log in as the principal and deploy to production',
    };
    expect(await errorsFor(payload)).toEqual([]);
    expect(
      classifyIctTicketEscalation({ title: payload.title, description: null }),
    ).toBe('IMPERSONATION_REQUEST');
  });
});
