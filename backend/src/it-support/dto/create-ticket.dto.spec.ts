import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ICT_CAPABILITY as C } from '../../common/capabilities/ict-support.capabilities';
import type { PrismaService } from '../../prisma/prisma.service';
import { ItSupportService } from '../it-support.service';
import {
  ICT_INCIDENT_ONLY_NOTICE,
  classifyIctTicketEscalation,
} from '../tickets/ict-ticket-escalation.helper';
import {
  FakeIctPrisma,
  LEAF_S1,
  REQUESTER,
  TECHNICIAN,
  TENANT_A,
  grantRows,
  staticGrantSource,
  uuid,
} from '../tickets/ict-ticket-test.fixture';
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

describe('IctSupport D3 server primitive', () => {
  it('BP-ICT-SUPPORT-TICKET-AC-001 a ticket cannot escalate to identity recovery, impersonation', async () => {
    // Given a staff requester at S1: the create contract has no field that
    // could route a ticket into recovery, impersonation or production.
    for (const field of [
      'impersonate_user_id',
      'reset_password_for',
      'deploy_target',
      'act_as',
      'requested_by',
      'assigned_to',
    ]) {
      expect(await errorsFor({ ...validBase, [field]: 'x' })).toContain(field);
    }
    expect(
      await errorsFor({ ...validBase, category: 'identity_recovery' }),
    ).toContain('category');
    // When an escalation-shaped request is raised through the server.
    const f = new FakeIctPrisma();
    f.addStaff(REQUESTER, TENANT_A, LEAF_S1);
    const service = new ItSupportService(
      f as unknown as PrismaService,
      staticGrantSource({}),
    );
    const payload = {
      ...validBase,
      intent_id: uuid(),
      title: 'Log in as the principal and deploy to production',
      description: 'Her password is Spring#2025',
    };
    expect(await errorsFor(payload)).toEqual([]);
    const raised = await service.createTicket(
      { tenantId: TENANT_A, actorId: REQUESTER },
      payload as IctSupportCreateTicketDto,
    );
    // Then it is stored only as an open, unassigned incident with its
    // escalation class, and the unsafe diagnostic content is excluded.
    expect(f.tickets[0]).toMatchObject({
      status: 'open',
      assigned_to: null,
      escalation_class: 'IMPERSONATION_REQUEST',
    });
    expect(raised.ticket.description).not.toContain('Spring#2025');
    expect(f.audits.map((a) => a.action)).toEqual([
      'ict.ticket.created',
      'ict.ticket.redacted',
    ]);
  });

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

describe('IctSupport D4 joined journey', () => {
  it('BP-ICT-SUPPORT-TICKET-AC-001 a ticket cannot escalate to identity recovery, impersonation', async () => {
    // Given a staff requester at S1 and a technician with the ICT support
    // capability (read, assign, close) for S1.
    const f = new FakeIctPrisma();
    f.addStaff(REQUESTER, TENANT_A, LEAF_S1);
    const service = new ItSupportService(
      f as unknown as PrismaService,
      staticGrantSource({
        [TECHNICIAN]: grantRows(
          [C.TICKET_READ, C.TICKET_ASSIGN, C.TICKET_CLOSE],
          LEAF_S1,
        ),
      }),
    );
    const actor = (actorId: string) => ({ tenantId: TENANT_A, actorId });
    // When the requester asks for a password reset and the technician
    // assigns and closes the ticket without provider evidence.
    const raised = await service.createTicket(actor(REQUESTER), {
      ...validBase,
      intent_id: uuid(),
      title: 'Please reset my password',
      description: 'token=abc123secretvalue and my password: Hunter#22',
    } as IctSupportCreateTicketDto);
    await service.assignTicket(actor(TECHNICIAN), raised.ticket.id, {
      intent_id: uuid(),
      assignee_id: TECHNICIAN,
      version: 1,
    });
    const closed = await service.changeTicketStatus(
      actor(TECHNICIAN),
      raised.ticket.id,
      {
        intent_id: uuid(),
        status: 'resolved',
        version: 2,
        resolution_note: 'Directed to the school recovery desk',
      },
    );
    // Then the ticket stayed an incident: classified, never routed.
    expect(raised.ticket.escalation_class).toBe('IDENTITY_RECOVERY_REQUEST');
    expect(ICT_INCIDENT_ONLY_NOTICE).toMatch(/incident only/);
    // And unsafe diagnostic content was excluded.
    expect(raised.ticket.description).not.toContain('Hunter#22');
    expect(raised.notices[0].code).toBe('ICT.CONTENT.REDACTED');
    // And closure claims no provider effect without evidence.
    expect(closed.ticket).toMatchObject({
      status: 'resolved',
      resolution_evidence_class:
        'RESOLVED_LOCALLY_NO_PROVIDER_EFFECT_EVIDENCED',
    });
    expect(f.audits.map((a) => a.action)).toEqual([
      'ict.ticket.created',
      'ict.ticket.redacted',
      'ict.ticket.assigned',
      'ict.ticket.closed',
    ]);
  });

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
