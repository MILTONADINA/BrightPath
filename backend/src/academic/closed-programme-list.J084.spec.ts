/** J084 (feature 02 STRUCT-PROG-008): no route writes the older programme list. */
import 'reflect-metadata';
import type { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { AcademicProgramsCoursesController } from '../academic-programs-courses.controller';
import { ClosedProgrammeListGuard } from './closed-programme-list.guard';

const asking = (method: string) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ method }) }),
  }) as unknown as ExecutionContext;

it('guards the whole controller of the older list', () => {
  expect(
    Reflect.getMetadata(GUARDS_METADATA, AcademicProgramsCoursesController),
  ).toContain(ClosedProgrammeListGuard);
});

it.each(['POST', 'PATCH', 'PUT', 'DELETE'])('refuses %s', (method) => {
  expect(() =>
    new ClosedProgrammeListGuard().canActivate(asking(method)),
  ).toThrow(
    expect.objectContaining({
      provenNoEffect: true,
      response: expect.objectContaining({ code: 'PROGRAMME_LIST_CLOSED' }),
    }) as Error,
  );
});

it.each(['GET', 'HEAD'])('leaves %s readable', (method) => {
  expect(new ClosedProgrammeListGuard().canActivate(asking(method))).toBe(true);
});
