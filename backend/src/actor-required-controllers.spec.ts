import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { ProgramsService } from './academic/programs.service';
import { AcademicProgramsCoursesController } from './academic-programs-courses.controller';
import { AttendanceService } from './attendance/attendance.service';
import { AttendanceSessionsController } from './attendance/attendance-sessions.controller';
import { AttendanceWriteController } from './attendance/attendance-write.controller';
import { ClassesService } from './classes/classes.service';
import { ClassesController } from './classes/classes.controller';
import { ClassesGradeLevelsController } from './classes/classes-grade-levels.controller';
import { OfflinePacksService } from './offline/offline-packs.service';
import { OfflineController } from './offline/offline.controller';
import { LeaveController } from './staff/leave/leave.controller';
import { WorkLeaveDepsProvider } from './staff/work-leave/work-leave-deps.provider';

// INV-TENANCY-012: an authenticated request that carries a tenant but no `sub`
// must be refused with 401 before any service runs (it used to be a TypeError
// -> 500 through `req.user!.sub`). The services are bare prototypes, so any
// call that gets past the guard fails with something other than a 401.
const noActor: Request = Object.assign(Object.create(null), {
  user: { tenant_id: 'tenant-1' },
});
const any = (): never => Object.create(null);
const proto = <T>(ctor: { prototype: T }): T => Object.create(ctor.prototype);

describe('controllers refuse a request without an actor', () => {
  const programs = new AcademicProgramsCoursesController(
    proto(ProgramsService),
  );
  const classes = new ClassesController(proto(ClassesService));
  const gradeLevels = new ClassesGradeLevelsController(proto(ClassesService));
  const attendanceWrite = new AttendanceWriteController(
    proto(AttendanceService),
  );
  const attendanceSessions = new AttendanceSessionsController(
    proto(AttendanceService),
  );
  const leave = new LeaveController(proto(WorkLeaveDepsProvider));
  const offline = new OfflineController(proto(OfflinePacksService));

  const cases: Array<[string, () => unknown]> = [
    ['academic createProgram', () => programs.createProgram(noActor, any())],
    ['academic findAllPrograms', () => programs.findAllPrograms(noActor)],
    [
      'academic enrollment counts',
      () => programs.getProgramEnrollmentCounts(noActor),
    ],
    ['academic findOneProgram', () => programs.findOneProgram('id', noActor)],
    [
      'academic updateProgram',
      () => programs.updateProgram('id', any(), noActor),
    ],
    ['academic removeProgram', () => programs.removeProgram('id', noActor)],
    ['classes findAll', () => classes.findAll(noActor, any())],
    ['grade levels list', () => gradeLevels.findAllGradeLevels(noActor)],
    [
      'grade levels sections',
      () => gradeLevels.findAllSections(noActor, any()),
    ],
    ['grade levels create', () => gradeLevels.createGradeLevel(noActor, any())],
    [
      'attendance createRecord',
      () => attendanceWrite.createRecord(noActor, any()),
    ],
    [
      'attendance createSession',
      () => attendanceSessions.createSession(noActor, any()),
    ],
    ['leave decide', () => leave.decide('id', any(), noActor)],
    ['leave cancel', () => leave.cancel('id', any(), noActor)],
    ['offline download', () => offline.download(noActor, 'id', any())],
  ];

  it.each(cases)('%s -> 401', async (_name, call) => {
    await expect(Promise.resolve().then(call)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  // The PWA install log is disabled in release 1 (feature 27 offline boundaries): it takes no
  // actor and refuses EVERY caller with the release-disabled 404, so a request
  // without an actor can never write an install record either.
  it('offline install is disabled for every caller -> 404', async () => {
    await expect(
      Promise.resolve().then(() => offline.install(any())),
    ).rejects.toMatchObject({
      constructor: NotFoundException,
      response: { code: 'RELEASE.OPERATION.DISABLED' },
    });
  });
});
