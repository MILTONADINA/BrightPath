import { prototypeFixture } from '../../test/prototype-fixture';
import { StudentsImportRowService } from './students-import-row.service';
import { requestFixture } from '../../test/request-fixture';
import { StudentsProvisionedAccountService } from './students-provisioned-account.service';
import { UnauthorizedException } from '@nestjs/common';
import { StudentsModule } from './students.module';
import { StudentsController } from './students.controller';
import { StudentsImportRowController } from './students-import-row.controller';
import { StudentsProvisionedAccountController } from './students-provisioned-account.controller';
import { CreateProvisionedStudentDto } from './dto/create-provisioned-student.dto';
import { ImportStudentRowDto } from './dto/import-student-row.dto';
import { validate } from 'class-validator';

describe('canonical student provisioning controllers', () => {
  it('exposes constructible validated transport contracts', () => {
    expect(new ImportStudentRowDto()).toBeInstanceOf(ImportStudentRowDto);
    expect(new CreateProvisionedStudentDto()).toBeInstanceOf(
      CreateProvisionedStudentDto,
    );
  });

  it('requires the canonical destination and provisioned profile identifiers', async () => {
    const base = {
      first_name: 'Amina',
      last_name: 'Diallo',
      admission_number: 'ADM-1',
      date_of_birth: '2012-01-01',
      gender: 'female',
      enrollment_date: '2026-08-24',
    };
    const importErrors = await validate(
      Object.assign(new ImportStudentRowDto(), base),
    );
    const provisionedErrors = await validate(
      Object.assign(new CreateProvisionedStudentDto(), {
        ...base,
        organization_id: '00000000-0000-4000-8000-000000000001',
      }),
    );

    expect(importErrors.map((error) => error.property)).toContain(
      'organization_id',
    );
    expect(provisionedErrors.map((error) => error.property)).toContain(
      'profile_id',
    );
  });

  it('forwards an import row with the authenticated actor identity', async () => {
    const service = {
      create: jest.fn().mockResolvedValue({ id: 'student-1' }),
    };
    const controller = new StudentsImportRowController(service as any);
    const dto: any = { organization_id: 'org-1' };

    await expect(
      controller.create(dto, { user: { sub: 'admin-1' } } as any),
    ).resolves.toEqual({ id: 'student-1' });
    expect(service.create).toHaveBeenCalledWith(dto, 'admin-1');
  });

  it('forwards a provisioned account with the authenticated actor identity', async () => {
    const service = {
      create: jest.fn().mockResolvedValue({ id: 'student-1' }),
    };
    const controller = new StudentsProvisionedAccountController(service as any);
    const dto: any = { profile_id: 'profile-1', organization_id: 'org-1' };

    await expect(
      controller.create(dto, { user: { sub: 'admin-1' } } as any),
    ).resolves.toEqual({ id: 'student-1' });
    expect(service.create).toHaveBeenCalledWith(dto, 'admin-1');
  });

  it('refuses with 401 before the services when no authenticated subject is present', () => {
    const importService = { create: jest.fn() };
    const provisionedService = { create: jest.fn() };

    expect(() =>
      new StudentsImportRowController(
        prototypeFixture(StudentsImportRowService, importService),
      ).create(
        new ImportStudentRowDto(),
        requestFixture({
          user: undefined,
        }),
      ),
    ).toThrow(UnauthorizedException);
    expect(() =>
      new StudentsProvisionedAccountController(
        prototypeFixture(StudentsProvisionedAccountService, provisionedService),
      ).create(
        new CreateProvisionedStudentDto(),
        requestFixture({ user: undefined }),
      ),
    ).toThrow(UnauthorizedException);

    expect(importService.create).not.toHaveBeenCalled();
    expect(provisionedService.create).not.toHaveBeenCalled();
  });

  it('registers both literal POST controllers before the student :id catch-all', () => {
    const controllers = Reflect.getMetadata(
      'controllers',
      StudentsModule,
    ) as unknown[];

    expect(controllers.indexOf(StudentsImportRowController)).toBeLessThan(
      controllers.indexOf(StudentsController),
    );
    expect(
      controllers.indexOf(StudentsProvisionedAccountController),
    ).toBeLessThan(controllers.indexOf(StudentsController));
  });
});
