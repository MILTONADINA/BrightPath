import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { CounselingActionsController } from './counseling-actions.controller';
import { CounselingSessionActionsService } from './counseling-session-actions.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CounselingCapabilityGuard } from './counseling-capability.guard';
import { CounselingLegacyAccessService } from './counseling-legacy-access.service';

const req = (over: Record<string, unknown> = {}) =>
  ({ user: { tenant_id: 't-1', sub: 'u-1' }, ...over }) as unknown as Request;

describe('CounselingActionsController', () => {
  let controller: CounselingActionsController;
  let service: jest.Mocked<CounselingSessionActionsService>;
  let audit: { log: jest.Mock };
  let access: {
    ownCounselor: jest.Mock;
    requireOwnSession: jest.Mock;
    requireWelfareInScope: jest.Mock;
  };

  beforeEach(async () => {
    service = {
      complete: jest.fn().mockResolvedValue({ id: 's-1' }),
      cancel: jest.fn().mockResolvedValue({ id: 's-1' }),
      scheduleFollowUp: jest.fn().mockResolvedValue({ id: 's-1' }),
      addNote: jest.fn().mockResolvedValue({ id: 'note-1' }),
    } as unknown as jest.Mocked<CounselingSessionActionsService>;
    access = {
      ownCounselor: jest.fn().mockResolvedValue('staff-1'),
      requireOwnSession: jest.fn().mockResolvedValue(undefined),
      requireWelfareInScope: jest.fn().mockResolvedValue(undefined),
    };
    audit = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CounselingActionsController],
      providers: [
        { provide: CounselingSessionActionsService, useValue: service },
        { provide: AuditService, useValue: audit },
        { provide: CounselingLegacyAccessService, useValue: access },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CounselingCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CounselingActionsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('complete delegates + audits', async () => {
    await controller.complete('s-1', { summary: 'S' }, req());
    expect(access.requireOwnSession).toHaveBeenCalledWith(
      't-1',
      undefined,
      'u-1',
      's-1',
    );
    expect(service.complete).toHaveBeenCalledWith('t-1', 's-1', {
      summary: 'S',
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceId: 's-1',
        changes: {
          scope: 'complete',
          category: 'session',
          purpose: 'counseling.session.write',
        },
      }),
    );
  });

  it('cancel delegates + audits', async () => {
    await controller.cancel('s-1', {}, req());
    expect(service.cancel).toHaveBeenCalledWith('t-1', 's-1');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: {
          scope: 'cancel',
          category: 'session',
          purpose: 'counseling.session.write',
        },
      }),
    );
  });

  it('followUp passes the date through', async () => {
    await controller.followUp('s-1', { followUpDate: '2026-07-01' }, req());
    expect(service.scheduleFollowUp).toHaveBeenCalledWith(
      't-1',
      's-1',
      '2026-07-01',
    );
  });

  it('addNote delegates + audits a CREATE', async () => {
    const result = await controller.addNote(
      's-1',
      { note_type: 'observation', content: 'Improved' },
      req(),
    );
    expect(service.addNote).toHaveBeenCalledWith('t-1', 's-1', {
      note_type: 'observation',
      content: 'Improved',
    });
    expect(result).toEqual({ id: 'note-1' });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATE',
        resourceId: 's-1',
        changes: {
          scope: 'note',
          category: 'session',
          purpose: 'counseling.session.write',
        },
      }),
    );
  });

  it('throws Forbidden without tenant context', () => {
    expect(() => controller.complete('s-1', {}, req({ user: {} }))).toThrow(
      ForbiddenException,
    );
    expect(() => controller.cancel('s-1', {}, req({ user: {} }))).toThrow(
      ForbiddenException,
    );
    expect(() =>
      controller.followUp('s-1', { followUpDate: 'x' }, req({ user: {} })),
    ).toThrow(ForbiddenException);
    expect(() =>
      controller.addNote(
        's-1',
        { note_type: 'observation', content: 'x' },
        req({ user: {} }),
      ),
    ).toThrow(ForbiddenException);
  });
});
