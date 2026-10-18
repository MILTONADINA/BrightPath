import { plainToInstance } from 'class-transformer';
import { WL_CODES } from '../common/graph-work-and-leave-policy-helper';
import { CreateLeaveRequestDto } from './leave/dto/create-leave-request.dto';
import type { AssessmentDto } from './dto/work-and-leave.dto';
import {
  ADMIN,
  O1,
  S1,
  U1,
  actor,
  createWorld,
  intent,
} from '../../test/support/work-and-leave-memory-db';

describe.each(['user_id', 'profile_id'] as const)(
  'separation of duties through staff.%s',
  (identity) => {
    it.each(['APPROVE', 'CORRECT'] as const)(
      'refuses self timesheet %s without advancing the head or history',
      async (kind) => {
        const w = createWorld();
        const sheet = await w.helper.prepareTimesheet(actor(ADMIN), {
          staff_id: S1,
          period_start: '2026-03-02',
          period_end: '2026-03-03',
          intent_id: intent(),
        });
        w.rows('staff')[0][identity] = ADMIN;

        await expect(
          w.helper.decideTimesheet(actor(ADMIN), sheet.id, kind, {
            expected_version: 1,
            entries: [],
            reason: 'Reviewed',
            review: { unresolved_days: true },
            intent_id: intent(),
          }),
        ).rejects.toMatchObject({ code: WL_CODES.TIMESHEET_SELF_APPROVAL });
        expect(w.rows('timesheets')[0].current_version).toBe(1);
        expect(w.rows('timesheet_versions')).toHaveLength(1);
        expect(w.rows('timesheet_versions')[0].state).toBe('DRAFT');
      },
    );

    it.each(['APPROVED', 'PARTIAL', 'REJECTED', 'approve', 'reject'] as const)(
      'refuses self leave %s without a decision, debit or new version',
      async (decision) => {
        const w = createWorld();
        await w.leave.entry(
          S1,
          {
            leave_type: 'annual',
            entry_type: 'ADJUSTMENT',
            days: '10',
            effective_on: '2026-01-01',
            reason: 'Opening adjustment',
            intent_id: intent(),
          },
          actor(ADMIN),
        );
        const head = await w.leave.createRequest(
          plainToInstance(CreateLeaveRequestDto, {
            leave_type: 'annual',
            start_date: '2026-06-01',
            end_date: '2026-06-02',
            total_days: 2,
            reason: 'Trip',
            intent_id: intent(),
          }),
          actor(U1),
        );
        w.rows('staff')[0][identity] = ADMIN;
        const id = String(head.id);
        const result =
          decision === 'approve'
            ? w.leaveService.approve(actor(ADMIN), id, intent())
            : decision === 'reject'
              ? w.leaveService.reject(actor(ADMIN), id, 'Reviewed', intent())
              : w.leaveService.decide(actor(ADMIN), id, {
                  decision,
                  approved_days: decision === 'PARTIAL' ? '1' : undefined,
                  reason: 'Reviewed',
                  expected_version: 1,
                  intent_id: intent(),
                });

        await expect(result).rejects.toMatchObject({
          code: WL_CODES.LEAVE_SELF_DECISION,
        });
        expect(w.rows('staff_leave_requests')[0].status).toBe('pending');
        expect(w.rows('staff_leave_requests')[0].version).toBe(1);
        expect(w.rows('leave_request_versions')).toHaveLength(1);
        expect(w.rows('leave_decisions')).toHaveLength(0);
        expect(w.rows('leave_balance_ledger')).toHaveLength(1);
      },
    );

    it.each(['record', 'correct'] as const)(
      'refuses to %s a self assessment without changing history',
      async (operation) => {
        const w = createWorld();
        await w.helper.publishCriteria(actor(ADMIN), {
          organization_id: O1,
          expected_version: 0,
          effective_from: '2026-01-01',
          criteria: [{ code: 'C1', label: 'Planning' }],
          permitted_sources: ['OBSERVATION_NOTES'],
          intent_id: intent(),
        });
        const dto: AssessmentDto = {
          staff_id: S1,
          criteria_version: 1,
          purpose: 'PERFORMANCE_REVIEW',
          ratings: { C1: 3 },
          reasons: 'Observed three lessons',
          sources: [],
          expected_version: 0,
          intent_id: intent(),
        };
        if (operation === 'correct') {
          const first = await w.helper.recordAssessment(actor(ADMIN), dto);
          dto.assessment_id = first.assessment_id;
          dto.expected_version = 1;
          dto.corrects_version = 1;
          dto.intent_id = intent();
        }
        w.rows('staff')[0][identity] = ADMIN;

        await expect(
          w.helper.recordAssessment(actor(ADMIN), dto),
        ).rejects.toMatchObject({ code: WL_CODES.ASSESSMENT_CONFLICT });
        const count = operation === 'correct' ? 1 : 0;
        expect(w.rows('performance_assessments')).toHaveLength(count);
        expect(w.rows('performance_assessment_versions')).toHaveLength(count);
        if (operation === 'correct')
          expect(w.rows('performance_assessments')[0].current_version).toBe(1);
      },
    );
  },
);
