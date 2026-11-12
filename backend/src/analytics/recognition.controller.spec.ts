import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
  ValidationPipe,
} from '@nestjs/common';
// @nestjs/swagger 11 exports no `dist/constants` subpath; this is the
// metadata key its @ApiResponse decorator writes (SWAGGER_API_RESPONSE).
const SWAGGER_API_RESPONSE = 'swagger/apiResponse';
import { ANALYTICS_CAPABILITY_KEY } from './analytics-capability.guard';
import {
  CorrectRecognitionAwardDto,
  PublishRecognitionAwardDto,
} from './dto/recognition.dto';
import {
  RecognitionAwardRow,
  RecognitionDefinitionRow,
  RecognitionScope,
  RecognitionStore,
} from './lms-analytics-recognition.helper';
import { RecognitionAwardsService } from './recognition-awards.service';
import { RecognitionController } from './recognition.controller';

/**
 * Feature 63 D4 anchor (FR-008, FR-009, FR-010, US-63.3): POST
 * /recognition/awards and POST /recognition/awards/:awardId/corrections at the
 * controller and DTO level. The controller runs with the real awards service
 * over an in-memory store that predicates tenant and school on every call.
 */

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '70000000-0000-4000-8000-000000000001';
const OTHER_SCHOOL = '70000000-0000-4000-8000-000000000002';
const STUDENT = '80000000-0000-4000-8000-000000000001';
const TEACHER = '40000000-0000-4000-8000-000000000003';
const APPROVER = '40000000-0000-4000-8000-000000000002';
const APPROVED = '90000000-0000-4000-8000-000000000001';
const LEADERBOARD = '90000000-0000-4000-8000-000000000002';
const UNAPPROVED = '90000000-0000-4000-8000-000000000003';
const intent = (n: number) =>
  `a0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

type ScopedDefinition = RecognitionDefinitionRow & {
  tenantId: string;
  organizationId: string;
};

class ScopedRecognitionStore implements RecognitionStore {
  definitions: ScopedDefinition[] = [];
  awards: RecognitionAwardRow[] = [];
  audience: Array<{ awardId: string; permittedFrom: Date; reason: string }> =
    [];
  consentCurrent = true;

  private inScope(
    scope: RecognitionScope,
    row: { tenantId: string; organizationId: string },
  ) {
    return (
      row.tenantId === scope.tenantId &&
      row.organizationId === scope.organizationId
    );
  }
  async findDefinition(scope: RecognitionScope, id: string) {
    const found = this.definitions.find(
      (d) => d.id === id && this.inScope(scope, d),
    );
    return found ? { ...found } : null;
  }
  async findAwardByIntent(scope: RecognitionScope, intentId: string) {
    return (
      this.awards.find(
        (a) => a.intentId === intentId && this.inScope(scope, a),
      ) ?? null
    );
  }
  async findAward(scope: RecognitionScope, awardId: string) {
    return (
      this.awards.find((a) => a.id === awardId && this.inScope(scope, a)) ??
      null
    );
  }
  async findLatestAward(
    scope: RecognitionScope,
    studentId: string,
    definitionId: string,
  ) {
    return (
      this.awards
        .filter(
          (a) =>
            a.studentId === studentId &&
            a.definitionId === definitionId &&
            this.inScope(scope, a),
        )
        .sort((x, y) => y.versionNo - x.versionNo)[0] ?? null
    );
  }
  async isConsentCurrent() {
    return this.consentCurrent;
  }
  async insertAwardVersion(
    _scope: RecognitionScope,
    row: RecognitionAwardRow,
    permittedFrom: Date,
    reason: string,
  ) {
    this.awards.push({ ...row });
    this.audience.push({ awardId: row.id, permittedFrom, reason });
  }
}

function definition(
  id: string,
  overrides: Partial<ScopedDefinition> = {},
): ScopedDefinition {
  return {
    id,
    createdBy: TEACHER,
    approvedBy: APPROVER,
    altText: 'Gold badge with an open book',
    consentRef: 'consent-term-1',
    effectiveFrom: new Date('2020-01-01T00:00:00Z'),
    effectiveTo: null,
    criteriaKind: 'milestone',
    tenantId: TENANT,
    organizationId: SCHOOL,
    ...overrides,
  };
}

function build() {
  const store = new ScopedRecognitionStore();
  store.definitions = [
    definition(APPROVED),
    definition(LEADERBOARD, { criteriaKind: 'leaderboard' }),
    definition(UNAPPROVED, { approvedBy: null }),
  ];
  const service = new RecognitionAwardsService(store);
  const prisma = {
    students: {
      findFirst: jest.fn(async ({ where }: { where: { id: string } }) =>
        where.id === STUDENT ? { id: STUDENT, organization_id: SCHOOL } : null,
      ),
    },
    recognition_awards: {
      findFirst: jest.fn(
        async ({ where }: { where: { id: string; tenant_id: string } }) => {
          const award = store.awards.find(
            (a) => a.id === where.id && a.tenantId === where.tenant_id,
          );
          return award ? { organization_id: award.organizationId } : null;
        },
      ),
    },
  };
  const controller = new RecognitionController(service, prisma as never);
  return { store, controller, prisma };
}

const request = (capability: string, schools: string[]) =>
  ({
    user: { sub: TEACHER, tenant_id: TENANT },
    capabilityGrants: {
      [capability]: { tenantWide: false, organizationIds: schools },
    },
  }) as never;

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const body = <T>(metatype: new () => T, value: Record<string, unknown>) =>
  pipe.transform(value, { type: 'body', metatype }) as Promise<T>;

it('BP-BLUEPRINT-0671-001 BP-BLUEPRINT-0671-AC-001: Recognition needs an approved accessible definition and is correctable', async () => {
  const { store, controller, prisma } = build();
  const publishReq = request('recognition.award.publish', [SCHOOL]);
  const correctReq = request('recognition.award.correct', [SCHOOL]);

  // Route contract: each route declares its own capability and a 201 response.
  const proto = RecognitionController.prototype;
  expect(
    Reflect.getMetadata(ANALYTICS_CAPABILITY_KEY, proto.publishAward),
  ).toEqual(['recognition.award.publish']);
  expect(
    Reflect.getMetadata(ANALYTICS_CAPABILITY_KEY, proto.correctAward),
  ).toEqual(['recognition.award.correct']);
  for (const handler of [proto.publishAward, proto.correctAward]) {
    expect(
      Reflect.getMetadata(SWAGGER_API_RESPONSE, handler),
    ).toHaveProperty('201');
  }

  // DTO: the legacy mutable is_public flag is not an input and is refused.
  for (const legacy of [{ is_public: true }, { isPublic: true }]) {
    await expect(
      body(PublishRecognitionAwardDto, {
        intent_id: intent(1),
        definitionId: APPROVED,
        studentRef: STUDENT,
        ...legacy,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  }
  // DTO: an award without a unique intent is refused.
  await expect(
    body(PublishRecognitionAwardDto, {
      definitionId: APPROVED,
      studentRef: STUDENT,
    }),
  ).rejects.toBeInstanceOf(BadRequestException);
  // DTO: a correction needs an intent and a reason.
  await expect(
    body(CorrectRecognitionAwardDto, { intent_id: intent(2), reason: '' }),
  ).rejects.toBeInstanceOf(BadRequestException);

  // No approved definition: denied, nothing written.
  const unapproved = await body(PublishRecognitionAwardDto, {
    intent_id: intent(3),
    definitionId: UNAPPROVED,
    studentRef: STUDENT,
  });
  await expect(
    controller.publishAward(unapproved, publishReq),
  ).rejects.toMatchObject({ response: { code: 'DEFINITION_NOT_APPROVED' } });
  await expect(
    controller.publishAward(unapproved, publishReq),
  ).rejects.toBeInstanceOf(UnprocessableEntityException);

  // A leaderboard rule is denied even when approved and consented.
  const ranked = await body(PublishRecognitionAwardDto, {
    intent_id: intent(4),
    definitionId: LEADERBOARD,
    studentRef: STUDENT,
  });
  await expect(
    controller.publishAward(ranked, publishReq),
  ).rejects.toMatchObject({ response: { code: 'RANKING_FORBIDDEN' } });

  // Stale consent for the audience is denied.
  store.consentCurrent = false;
  const stale = await body(PublishRecognitionAwardDto, {
    intent_id: intent(5),
    definitionId: APPROVED,
    studentRef: STUDENT,
  });
  await expect(controller.publishAward(stale, publishReq)).rejects.toBeInstanceOf(
    ConflictException,
  );
  expect(store.awards).toHaveLength(0);
  store.consentCurrent = true;

  // A caller outside the learner's school cannot award.
  await expect(
    controller.publishAward(
      stale,
      request('recognition.award.publish', [OTHER_SCHOOL]),
    ),
  ).rejects.toBeInstanceOf(ForbiddenException);
  expect(store.awards).toHaveLength(0);

  // Approved accessible definition, current consent, unique intent: published.
  const approved = await body(PublishRecognitionAwardDto, {
    intent_id: intent(6),
    definitionId: APPROVED,
    studentRef: STUDENT,
  });
  const first = await controller.publishAward(approved, publishReq);
  expect(first.version).toBe(1);
  expect(prisma.students.findFirst).toHaveBeenCalledWith(
    expect.objectContaining({
      where: expect.objectContaining({ id: STUDENT, tenant_id: TENANT }),
    }),
  );
  // Same intent replays the same award and writes nothing new.
  await expect(controller.publishAward(approved, publishReq)).resolves.toEqual(
    first,
  );
  expect(store.awards).toHaveLength(1);

  // A correction outside the caller's school is refused before any write.
  const fix = await body(CorrectRecognitionAwardDto, {
    intent_id: intent(7),
    reason: 'wrong book count',
  });
  await expect(
    controller.correctAward(
      first.awardId,
      fix,
      request('recognition.award.correct', [OTHER_SCHOOL]),
    ),
  ).rejects.toBeInstanceOf(ForbiddenException);
  expect(store.awards).toHaveLength(1);

  // The correction appends version 2 and keeps the prior award and audience history.
  const corrected = await controller.correctAward(
    first.awardId,
    fix,
    correctReq,
  );
  expect(corrected.version).toBe(2);
  expect(prisma.recognition_awards.findFirst).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { id: first.awardId, tenant_id: TENANT },
    }),
  );
  const prior = store.awards.find((a) => a.id === first.awardId);
  expect(prior).toMatchObject({ versionNo: 1, state: 'PUBLISHED' });
  expect(store.awards.find((a) => a.id === corrected.awardId)).toMatchObject({
    versionNo: 2,
    state: 'CORRECTED',
    supersedesId: first.awardId,
  });
  expect(store.audience.map((row) => row.awardId)).toEqual([
    first.awardId,
    corrected.awardId,
  ]);
  expect(store.audience[1].reason).toBe('wrong book count');

  // Correcting the superseded version again is a stale write.
  const again = await body(CorrectRecognitionAwardDto, {
    intent_id: intent(8),
    reason: 'second fix',
  });
  await expect(
    controller.correctAward(first.awardId, again, correctReq),
  ).rejects.toBeInstanceOf(ConflictException);
  expect(store.awards).toHaveLength(2);
});
