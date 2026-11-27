import {
  CallHandler,
  ConflictException,
  ExecutionContext,
} from '@nestjs/common';
import { Request } from 'express';
import { defer, lastValueFrom } from 'rxjs';
import { ErrorCode } from '../common/errors/error-codes';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { PrismaService } from '../prisma/prisma.service';
import { AdmissionsLeadController } from './admissions-lead.controller';
import { AdmissionsLeadFollowUpDto } from './dto/admissions-lead-staff.dto';
import {
  grantsByUser,
  LEAD_ID,
  LEAD_OWNER,
  LEAD_PURPOSE,
  LEAD_SCHOOL,
  LEAD_STAFF,
  LEAD_TENANT,
  leadHarness,
  seededLead,
} from './testing/admissions-lead.spec-helper';

// FR-019 (INV-CONC-008) on the lead follow-up route: the shared IdempotencyInterceptor
// binds the Idempotency-Key to actor, scope and content, so the same key with a
// different body answers IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST and runs
// nothing; the intent_id replay rule refuses the same intent with a changed body.

const FIRST_IDEMPOTENCY_VALUE = 'key-fr019-lead-followup-01';

type Stored = { response: unknown; expires_at: Date };

function keyStore() {
  const rows = new Map<string, Stored>();
  return {
    idempotency_keys: {
      create: async ({ data }: { data: Stored & { key: string } }) => {
        if (rows.has(data.key)) {
          throw Object.assign(new Error('unique'), { code: 'P2002' });
        }
        rows.set(data.key, {
          response: data.response,
          expires_at: data.expires_at,
        });
        return {};
      },
      findFirst: async ({ where }: { where: { key: string } }) =>
        rows.get(where.key) ?? null,
      update: async ({
        where,
        data,
      }: {
        where: { key: string };
        data: Stored;
      }) => {
        rows.set(where.key, { ...(rows.get(where.key) as Stored), ...data });
        return {};
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { key: string };
        data: Stored;
      }) => {
        const row = rows.get(where.key);
        if (!row) return { count: 0 };
        rows.set(where.key, { ...row, ...data });
        return { count: 1 };
      },
      deleteMany: async () => ({ count: 0 }),
    },
  };
}

function dto(intent: string, disposition: string) {
  return Object.assign(new AdmissionsLeadFollowUpDto(), {
    intent_id: intent,
    organization_id: LEAD_SCHOOL,
    purpose: LEAD_PURPOSE,
    channel: 'EMAIL',
    disposition,
    assigned_owner_id: LEAD_OWNER,
  });
}

function request(body: object): Request {
  const url = `/api/v1/leads/${LEAD_ID}/follow-ups`;
  return {
    method: 'POST',
    path: url,
    url,
    headers: { 'idempotency-key': FIRST_IDEMPOTENCY_VALUE },
    user: { sub: LEAD_STAFF, tenant_id: LEAD_TENANT },
    body,
    query: {},
    params: { id: LEAD_ID },
  } as unknown as Request;
}

async function setup() {
  const h = await leadHarness({
    leads: [seededLead()],
    grantSource: grantsByUser({
      [LEAD_STAFF]: [LEAD_SCHOOL],
      [LEAD_OWNER]: [LEAD_SCHOOL],
    }),
  });
  const controller = new AdmissionsLeadController(
    h.followUps,
    h.conversions,
    h.inbox,
  );
  const interceptor = new IdempotencyInterceptor(
    keyStore() as unknown as PrismaService,
  );
  const send = (body: AdmissionsLeadFollowUpDto): Promise<unknown> => {
    const req = request(body);
    const context = {
      switchToHttp: () => ({ getRequest: () => req }),
      getHandler: () => send,
      getClass: () => AdmissionsLeadController,
    } as unknown as ExecutionContext;
    const next: CallHandler = {
      handle: () => defer(() => controller.recordFollowUp(req, LEAD_ID, body)),
    };
    return lastValueFrom(interceptor.intercept(context, next));
  };
  return { h, controller, send };
}

async function reason(promise: Promise<unknown>): Promise<unknown> {
  const error = await promise.then(
    () => undefined,
    (e: unknown) => e,
  );
  return error instanceof ConflictException
    ? (error.getResponse() as { code?: string }).code
    : (error as { code?: string } | undefined)?.code;
}

describe('FR-019 lead follow-up idempotency', () => {
  it('replays the stored response for the same key and body with one follow-up', async () => {
    const { h, send } = await setup();
    const first = await send(dto('intent-fr019-lead-01', 'CONTACTED'));
    const replay = await send(dto('intent-fr019-lead-01', 'CONTACTED'));

    expect(replay).toEqual(first);
    expect(h.tables.admission_lead_followups).toHaveLength(1);
  });

  it('answers the same key with a different body IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST and runs nothing', async () => {
    const { h, send } = await setup();
    await send(dto('intent-fr019-lead-02', 'CONTACTED'));

    const code = await reason(send(dto('intent-fr019-lead-03', 'NO_ANSWER')));

    expect(code).toBe(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST);
    expect(h.tables.admission_lead_followups).toHaveLength(1);
  });

  it('refuses a reused intent_id with a changed body through a fresh key', async () => {
    const { h, controller } = await setup();
    await controller.recordFollowUp(
      request({}),
      LEAD_ID,
      dto('intent-fr019-lead-04', 'CONTACTED'),
    );

    const code = await reason(
      controller.recordFollowUp(
        request({}),
        LEAD_ID,
        dto('intent-fr019-lead-04', 'NO_ANSWER'),
      ),
    );

    expect(code).toBe(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST);
    expect(h.tables.admission_lead_followups).toHaveLength(1);
  });
});
