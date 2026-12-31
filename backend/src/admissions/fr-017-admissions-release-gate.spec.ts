import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AdmissionsModule } from './admissions.module';
import { AdmissionsDecisionModule } from './admissions-decision.module';
import { AdmissionsLeadModule } from './admissions-lead.module';
import { RateLimitService } from '../cache/rate-limit.service';
import { AdmissionsReleaseGuard } from './admissions-release.guard';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ADMISSIONS_ROW_IDS,
  admissionsOperationDisabledError,
  isAdmissionsRowAdmitted,
} from './admissions-release-profile';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode, ERROR_STATUS_MAP } from '../common/errors/error-codes';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

// FR-017 (BP-RELEASE-AC-001, INV-AUTHZ-028): while FIRST_SCHOOL_PORTAL_V1 keeps
// admissions rows disabled, each operation has no reachable success path and
// answers the typed denial RELEASE.OPERATION.DISABLED on the server.

const DECIDE_INTENT = 'intent-fr017-decide-01';
const APPLICANT_ID = 'application-fr017-0001';

// FR-004 decision route lives in AdmissionsDecisionModule, whose service needs
// PrismaService and AuditService. These global doubles stand in for them so the
// gate test loads no database connection; the gate itself is unchanged.
class FrSeventeenDoublesModule {}
const FR017_DOUBLES = {
  module: FrSeventeenDoublesModule,
  global: true,
  providers: [
    { provide: PrismaService, useValue: {} },
    { provide: AuditService, useValue: { logAwait: jest.fn() } },
    { provide: RateLimitService, useValue: { check: jest.fn() } },
  ],
  exports: [PrismaService, AuditService, RateLimitService],
};

describe('feature 04 FR-017 admissions release gate (BP-RELEASE-AC-001) (navigation is proved in the portal by BP-RELEASE-AC-001.FR-017.feature-04-navigation.test.tsx)', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  let app: INestApplication;

  beforeAll(async () => {
    // Development/test runtime on purpose: the gate must deny here too, not
    // only in production (ReleaseAdmissionGuard denies only deployed runtimes).
    process.env.NODE_ENV = 'test';
    const moduleRef = await Test.createTestingModule({
      imports: [
        AdmissionsModule,
        AdmissionsDecisionModule,
        AdmissionsLeadModule,
        FR017_DOUBLES,
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    process.env.NODE_ENV = originalNodeEnv;
  });

  describe('closed catalogue under FIRST_SCHOOL_PORTAL_V1', () => {
    it('admits no admissions row (no reachable success path)', () => {
      expect(ADMISSIONS_ROW_IDS).toHaveLength(14);
      for (const row of ADMISSIONS_ROW_IDS) {
        expect(isAdmissionsRowAdmitted(row)).toBe(false);
      }
    });

    it('denies an id outside the closed catalogue', () => {
      expect(isAdmissionsRowAdmitted('BP-UNKNOWN-OPERATION-001')).toBe(false);
    });

    it('maps the disabled-operation code to 404', () => {
      expect(ERROR_STATUS_MAP[ErrorCode.RELEASE_OPERATION_DISABLED]).toBe(404);
      expect(
        admissionsOperationDisabledError('BP-ADMISSION-DECIDE-001'),
      ).toBeInstanceOf(DomainException);
    });
  });

  describe('HTTP routes answer the typed denial before any domain read', () => {
    it('refuses POST decision with RELEASE.OPERATION.DISABLED', async () => {
      const res = await request(app.getHttpServer())
        .post(`/admissions/applications/${APPLICANT_ID}/decision`)
        .send({ intent_id: DECIDE_INTENT, outcome: 'ADMIT' })
        .expect(404);

      expect(res.body).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
        details: { operation: 'BP-ADMISSION-DECIDE-001' },
      });
    });

    it('refuses POST offer response with RELEASE.OPERATION.DISABLED', async () => {
      const res = await request(app.getHttpServer())
        .post('/admissions/offers/offer-fr017-0001/response')
        .send({ intent_id: DECIDE_INTENT, response: 'accept' })
        .expect(404);

      expect(res.body).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
        details: { operation: 'BP-OFFER-RESPOND-001' },
      });
    });

    it('refuses the pre-auth public lead route with no authentication', async () => {
      const res = await request(app.getHttpServer())
        .post('/public/leads')
        .send({ intent_id: DECIDE_INTENT })
        .expect(404);

      expect(res.body).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
        details: { operation: 'BP-LEAD-CAPTURE-001' },
      });
    });

    it('refuses lead follow-up with RELEASE.OPERATION.DISABLED', async () => {
      const res = await request(app.getHttpServer())
        .post('/leads/lead-fr017-0001/follow-ups')
        .send({ intent_id: DECIDE_INTENT })
        .expect(404);

      expect(res.body).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
        details: { operation: 'BP-LEAD-FOLLOWUP-001' },
      });
    });

    it('refuses lead conversion and the lead inbox with RELEASE.OPERATION.DISABLED', async () => {
      const conversion = await request(app.getHttpServer())
        .post('/leads/lead-fr017-0001/conversion')
        .send({ intent_id: DECIDE_INTENT })
        .expect(404);
      const inbox = await request(app.getHttpServer())
        .get('/leads?organization_id=none')
        .expect(404);

      expect(conversion.body).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
        details: { operation: 'BP-LEAD-CONVERSION-IDENTITY-001' },
      });
      expect(inbox.body).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
        details: { operation: 'BP-LEAD-FOLLOWUP-001' },
      });
    });

    it('denies before body validation, so a malformed body gets the same denial', async () => {
      const res = await request(app.getHttpServer())
        .post('/public/leads')
        .send({})
        .expect(404);

      expect(res.body).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      });
    });

    it('does not echo the submitted identifiers in the denial', async () => {
      const res = await request(app.getHttpServer())
        .post(`/admissions/applications/${APPLICANT_ID}/decision`)
        .send({ intent_id: DECIDE_INTENT })
        .expect(404);

      expect(JSON.stringify(res.body)).not.toContain(APPLICANT_ID);
      expect(JSON.stringify(res.body)).not.toContain(DECIDE_INTENT);
    });
  });

  describe('guard fails closed', () => {
    const guard = new AdmissionsReleaseGuard(new Reflector());

    function contextWithRow(row: string | undefined): ExecutionContext {
      const handler = function handler() {};
      const controller = class Controller {};
      Reflect.defineMetadata('admissionsRowId', row, handler);
      return {
        getHandler: () => handler,
        getClass: () => controller,
      } as unknown as ExecutionContext;
    }

    it('denies a handler with no catalogue binding', () => {
      expect(() => guard.canActivate(contextWithRow(undefined))).toThrow(
        expect.objectContaining({
          response: expect.objectContaining({
            code: ErrorCode.RELEASE_OPERATION_DISABLED,
          }),
        }),
      );
    });

    it('denies a bound row the profile does not admit', () => {
      expect(() =>
        guard.canActivate(contextWithRow('BP-LEAD-CAPTURE-001')),
      ).toThrow(DomainException);
    });
  });
});
