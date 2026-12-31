import {
  INestApplication,
  CanActivate,
  ExecutionContext,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { BoardingPlacementsController } from './boarding-placements.controller';
import { BoardingService } from './boarding.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PlacementRoomSchoolGuard } from './placement-room-school.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { redactBoardingValue } from './boarding-redaction.helper';

const authenticate: CanActivate = {
  canActivate: (context: ExecutionContext) => {
    const req = context.switchToHttp().getRequest<{ user?: unknown }>();
    req.user = { tenant_id: 'tenant-1', sub: 'user-1' };
    return true;
  },
};

describe('boarding redaction (FR-013, INV-SEC-005)', () => {
  let app: INestApplication;
  const allocateBed = jest.fn();

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [BoardingPlacementsController],
      providers: [{ provide: BoardingService, useValue: { allocateBed } }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(authenticate)
      .overrideGuard(PlacementRoomSchoolGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('FR-013 an error body drops welfare, health, conduct and contact details through the real route', async () => {
    allocateBed.mockRejectedValueOnce(
      new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'Guardian +254 712 345 678 (parent@example.org) refused placement',
        {
          welfare_note: 'counselling referral',
          sick_bay: 'asthma',
          conduct_record: 'suspended once',
          recipient_phone: '+254 712 345 678',
          bed_number: 'B-4',
        },
      ),
    );

    const res = await request(app.getHttpServer())
      .post('/boarding/placements')
      .send({
        learner_id: '0f5f6a7e-1111-4a22-8a33-000000000001',
        room_id: '0f5f6a7e-2222-4a22-8a33-000000000002',
        bed_number: 'B-4',
        start_date: '2026-01-10',
        reason: 'Dormitory placement',
        intent_id: '0f5f6a7e-3333-4a22-8a33-000000000003',
      });

    expect(res.status).toBe(403);
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(
      /welfare|counselling|sick|asthma|conduct|suspended/i,
    );
    expect(body).not.toMatch(/recipient_phone|712 345 678|parent@example\.org/);
    expect(res.body.error.message).not.toContain('712 345');
    // Feature 80 FR-020 runs the secret-shape scrub before the email rule, so the
    // address is replaced by a redaction marker in place (never echoed).
    expect(res.body.error.message).not.toContain('parent@example.org');
    expect(res.body.error.message).toMatch(
      /\(\[redacted(-email)?\]\) refused placement$/,
    );
    expect(res.body.error.details).toEqual({ bed_number: 'B-4' });
  });

  it('FR-013 a non-protected detail is kept, and nested protected keys are removed', () => {
    expect(
      redactBoardingValue({
        bed_number: 'B-4',
        student: { first_name: 'Amina', guardian_phone: '+254 712 345 678' },
        notes: [{ health: 'diabetic', text: 'ok' }],
      }),
    ).toEqual({
      bed_number: 'B-4',
      student: { first_name: 'Amina' },
      notes: [{ text: 'ok' }],
    });
  });
});
