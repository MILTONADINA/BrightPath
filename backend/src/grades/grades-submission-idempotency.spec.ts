import { BadRequestException, ConflictException } from '@nestjs/common';
import { firstValueFrom, from } from 'rxjs';
import { GradesSubmissionController } from './grades-submission.controller';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import type { SubmitAssessmentGradesDto } from './dto/submit-assessment-grades.dto';

// BP-GRADE-SUBMIT-001 explicit intent (CTO answer 3): the submit's Idempotency-Key
// must equal intent_id, and the repo's global IdempotencyInterceptor is the layer
// that collapses a replay. This drives the real interceptor and controller against
// an in-memory idempotency_keys table, so the replay is proven, not assumed.

const INTENT = '5d1f0e2a-6c1b-4a8e-9b1f-2f3a4b5c6d7e';
const OTHER_INTENT = '7a2c9e4b-1d3f-4e5a-8b6c-0f1e2d3c4b5a';
const T = '2026-11-09T10:00:00.000Z';
const ASSESSMENT_ID = '3f8a2b1c-4d5e-4f60-8a71-92b3c4d5e6f7';
const CALLER_USER = { sub: 'teacher-1', tenant_id: 't1' };

type Row = { response: unknown; expires_at: Date };

function fakeIdempotencyPrisma() {
  const rows = new Map<string, Row>();
  const idempotency_keys = {
    create: jest.fn(
      async ({
        data,
      }: {
        data: { key: string; response: unknown; expires_at: Date };
      }) => {
        if (rows.has(data.key))
          throw Object.assign(new Error('duplicate'), { code: 'P2002' });
        rows.set(data.key, {
          response: data.response,
          expires_at: data.expires_at,
        });
        return data;
      },
    ),
    findFirst: jest.fn(
      async ({ where }: { where: { key: string } }) =>
        rows.get(where.key) ?? null,
    ),
    update: jest.fn(
      async ({ where, data }: { where: { key: string }; data: Row }) => {
        const row = rows.get(where.key);
        if (!row) throw new Error('missing row');
        row.response = data.response;
        row.expires_at = data.expires_at;
        return row;
      },
    ),
    updateMany: jest.fn(async () => ({ count: 0 })),
  };
  return { prisma: { idempotency_keys }, idempotency_keys };
}

function submitRequest(opts: { key?: string; dto: SubmitAssessmentGradesDto }) {
  return {
    headers: opts.key === undefined ? {} : { 'idempotency-key': opts.key },
    method: 'POST',
    path: `/grades/assessments/${ASSESSMENT_ID}/submit`,
    url: `/grades/assessments/${ASSESSMENT_ID}/submit`,
    body: opts.dto,
    query: {},
    params: { id: ASSESSMENT_ID },
    user: { ...CALLER_USER },
    authorizedRoles: ['teacher'],
  };
}

function dto(intent: string): SubmitAssessmentGradesDto {
  return {
    intent_id: intent,
    base_version: T,
    grades_base_version: T,
  } as SubmitAssessmentGradesDto;
}

function setup() {
  const submissions = {
    submitAssessment: jest.fn(async (id: string) => ({
      id,
      status: 'submitted',
      updated_at: new Date(T),
    })),
  };
  const controller = new GradesSubmissionController(submissions as never);
  const { prisma, idempotency_keys } = fakeIdempotencyPrisma();
  const interceptor = new IdempotencyInterceptor(prisma as never);

  // Drive one HTTP request through the global interceptor into the real handler.
  const send = (request: ReturnType<typeof submitRequest>) => {
    const context = {
      getHandler: () => GradesSubmissionController.prototype.submit,
      getClass: () => GradesSubmissionController,
      switchToHttp: () => ({ getRequest: () => request }),
    } as never;
    const next = {
      handle: () =>
        from(
          Promise.resolve().then(() =>
            controller.submit(
              ASSESSMENT_ID,
              request.body as SubmitAssessmentGradesDto,
              request.headers['idempotency-key'] as string | undefined,
              {
                user: request.user,
                authorizedRoles: request.authorizedRoles,
              } as never,
            ),
          ),
        ),
    };
    return firstValueFrom(interceptor.intercept(context, next));
  };

  return { controller, submissions, send, idempotency_keys };
}

describe('BP-GRADE-SUBMIT-001 explicit intent (Idempotency-Key = intent_id)', () => {
  it('collapses a replay with the same intent and body to the first committed response, with one effect', async () => {
    const { submissions, send } = setup();

    const first = await send(submitRequest({ key: INTENT, dto: dto(INTENT) }));
    const replay = await send(submitRequest({ key: INTENT, dto: dto(INTENT) }));

    expect(replay).toEqual(first);
    expect(first).toMatchObject({ id: ASSESSMENT_ID, status: 'submitted' });
    expect(submissions.submitAssessment).toHaveBeenCalledTimes(1);
  });

  it('refuses a reused intent key bound to a different request body, and runs no second submit', async () => {
    const { submissions, send } = setup();

    await send(submitRequest({ key: INTENT, dto: dto(INTENT) }));
    const changed = {
      ...dto(INTENT),
      grades_base_version: '2026-11-09T12:00:00.000Z',
    } as SubmitAssessmentGradesDto;
    const error = await send(
      submitRequest({ key: INTENT, dto: changed }),
    ).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(submissions.submitAssessment).toHaveBeenCalledTimes(1);
  });

  it('refuses a submit whose Idempotency-Key header differs from intent_id, before any write', async () => {
    const { controller, submissions } = setup();

    expect(() =>
      controller.submit(ASSESSMENT_ID, dto(INTENT), OTHER_INTENT, {
        user: CALLER_USER,
        authorizedRoles: ['teacher'],
      } as never),
    ).toThrow(BadRequestException);
    expect(submissions.submitAssessment).not.toHaveBeenCalled();
  });

  it('refuses a submit that carries no Idempotency-Key header', () => {
    const { controller, submissions } = setup();

    expect(() =>
      controller.submit(ASSESSMENT_ID, dto(INTENT), undefined, {
        user: CALLER_USER,
        authorizedRoles: ['teacher'],
      } as never),
    ).toThrow(BadRequestException);
    expect(submissions.submitAssessment).not.toHaveBeenCalled();
  });
});
