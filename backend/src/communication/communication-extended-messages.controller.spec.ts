import { UnauthorizedException } from '@nestjs/common';
import { ForbiddenException, ParseUUIDPipe } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationExtendedMessagesController } from './communication-extended-messages.controller';
import { CommunicationExtendedMessagesService } from './communication-extended-messages.service';
import { CommunicationStudentThreadService } from './communication-student-thread.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CommSendPermissionGuard } from './comm-send-permission.guard';

describe('CommunicationExtendedMessagesController', () => {
  let controller: CommunicationExtendedMessagesController;
  let service: Record<string, jest.Mock>;
  let studentThread: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      broadcast: jest.fn(),
      parentToSchool: jest.fn(),
      archiveMessage: jest.fn(),
    };
    studentThread = { studentThread: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommunicationExtendedMessagesController],
      providers: [
        { provide: CommunicationExtendedMessagesService, useValue: service },
        {
          provide: CommunicationStudentThreadService,
          useValue: studentThread,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CommSendPermissionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CommunicationExtendedMessagesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('broadcast forwards tenant, sender and dto', () => {
    service.broadcast.mockReturnValue({ dispatched: 5 });
    const req = { user: { tenant_id: 't-1', sub: 'u-1' } } as never;
    const dto = { audience: 'all', body: 'hi' } as never;
    expect(controller.broadcast(dto, req)).toEqual({ dispatched: 5 });
    expect(service.broadcast).toHaveBeenCalledWith('t-1', 'u-1', dto, []);
  });

  it('broadcast refuses with 401 and never calls the service when sub absent', () => {
    const req = { user: { tenant_id: 't-2' } } as never;
    const dto = { audience: 'staff', body: 'x' } as never;
    expect(() => controller.broadcast(dto, req)).toThrow(UnauthorizedException);
    expect(service.broadcast).not.toHaveBeenCalled();
  });

  it('parentToSchool forwards tenant, parent, dto and caller roles', () => {
    service.parentToSchool.mockReturnValue({ delivered: true });
    const req = {
      user: { tenant_id: 't-3', sub: 'p-3' },
      userRoles: ['parent'],
    } as never;
    const dto = { childId: 'c-3', body: 'about my child' } as never;
    controller.parentToSchool(dto, req);
    expect(service.parentToSchool).toHaveBeenCalledWith('t-3', 'p-3', dto, [
      'parent',
    ]);
  });

  it('parentToSchool excludes support roles that did not authorize the parent route', () => {
    service.parentToSchool.mockReturnValue({ delivered: true });
    const req = {
      user: { tenant_id: 't-3', sub: 'p-3' },
      userRoles: ['parent', 'nurse'],
      authorizedRoles: ['parent'],
    } as never;
    const dto = { childId: 'c-3', body: 'about my child' } as never;

    controller.parentToSchool(dto, req);

    expect(service.parentToSchool).toHaveBeenCalledWith('t-3', 'p-3', dto, [
      'parent',
    ]);
  });

  it('parentToSchool defaults to empty roles when none on request', () => {
    service.parentToSchool.mockReturnValue({ delivered: true });
    const req = { user: { tenant_id: 't-3', sub: 'p-3' } } as never;
    const dto = { childId: 'c-3', body: 'about my child' } as never;
    controller.parentToSchool(dto, req);
    expect(service.parentToSchool).toHaveBeenCalledWith('t-3', 'p-3', dto, []);
  });

  it('throws Forbidden when no tenant context on broadcast', () => {
    const req = { user: { sub: 'u-x' } } as never;
    expect(() => controller.broadcast({} as never, req)).toThrow(
      ForbiddenException,
    );
    expect(service.broadcast).not.toHaveBeenCalled();
  });

  it('archive forwards tenant, recipient and message id', () => {
    service.archiveMessage.mockReturnValue({ success: true, archived: 1 });
    const req = { user: { tenant_id: 't-4', sub: 'u-4' } } as never;
    expect(controller.archive('m-4', req)).toEqual({
      success: true,
      archived: 1,
    });
    expect(service.archiveMessage).toHaveBeenCalledWith('t-4', 'u-4', 'm-4');
  });

  it('archive refuses with 401 and never calls the service when sub absent', () => {
    const req = { user: { tenant_id: 't-5' } } as never;
    expect(() => controller.archive('m-5', req)).toThrow(UnauthorizedException);
    expect(service.archiveMessage).not.toHaveBeenCalled();
  });

  it('studentMessages forwards tenant, user, studentId and roles', () => {
    studentThread.studentThread.mockReturnValue([{ id: 'm-1' }]);
    const req = {
      user: { tenant_id: 't-6', sub: 'p-6' },
      userRoles: ['parent'],
    } as never;
    expect(controller.studentMessages('s-6', req)).toEqual([{ id: 'm-1' }]);
    expect(studentThread.studentThread).toHaveBeenCalledWith(
      't-6',
      'p-6',
      's-6',
      ['parent'],
    );
  });

  it('studentMessages preserves family scope for an excluded support role', () => {
    const req = {
      user: { tenant_id: 't-6', sub: 'p-6' },
      userRoles: ['parent', 'nurse'],
      authorizedRoles: ['parent'],
    } as never;

    controller.studentMessages('s-6', req);

    expect(studentThread.studentThread).toHaveBeenCalledWith(
      't-6',
      'p-6',
      's-6',
      ['parent'],
    );
  });

  it('studentMessages retains tenant-wide scope for a staff role that authorized the route', () => {
    const req = {
      user: { tenant_id: 't-6', sub: 'teacher-6' },
      userRoles: ['parent', 'teacher'],
      authorizedRoles: ['parent', 'teacher'],
    } as never;

    controller.studentMessages('s-6', req);

    expect(studentThread.studentThread).toHaveBeenCalledWith(
      't-6',
      'teacher-6',
      's-6',
      ['parent', 'teacher'],
    );
  });

  it('studentMessages throws Forbidden when no tenant context', () => {
    const req = { user: { sub: 'p-x' } } as never;
    expect(() => controller.studentMessages('s-x', req)).toThrow(
      ForbiddenException,
    );
    expect(studentThread.studentThread).not.toHaveBeenCalled();
  });

  // Guards a malformed :studentId / :id (non-UUID) → 400 instead of Prisma
  // P2023 leaking as a 500, matching sibling controllers.
  const pipesFor = (method: string, paramIndex: number) => {
    const meta =
      Reflect.getMetadata(
        ROUTE_ARGS_METADATA,
        CommunicationExtendedMessagesController,
        method,
      ) ?? {};
    const entry = Object.values(meta).find(
      (v: unknown) => (v as { index: number }).index === paramIndex,
    ) as { pipes?: unknown[] } | undefined;
    return entry?.pipes ?? [];
  };

  it('studentMessages validates studentId with ParseUUIDPipe', () => {
    const pipes = pipesFor('studentMessages', 0);
    expect(pipes).toContain(ParseUUIDPipe);
  });

  it('archive validates message id with ParseUUIDPipe', () => {
    const pipes = pipesFor('archive', 0);
    expect(pipes).toContain(ParseUUIDPipe);
  });
});
