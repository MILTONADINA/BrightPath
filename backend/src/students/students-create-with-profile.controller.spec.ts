import { CreateStudentWithProfileDto } from './dto/create-student-with-profile.dto';
import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { StudentsCreateWithProfileController } from './students-create-with-profile.controller';
import { StudentsCreateWithProfileService } from './students-create-with-profile.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('StudentsCreateWithProfileController', () => {
  let controller: StudentsCreateWithProfileController;
  const service = { create: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudentsCreateWithProfileController],
      providers: [
        { provide: StudentsCreateWithProfileService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(StudentsCreateWithProfileController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates create with the dto and JWT subject', async () => {
    service.create.mockResolvedValue({ id: 's1' });
    const req: any = { user: { sub: 'u1' } };
    const dto: any = { p_full_name: 'Jane Doe', p_admission_number: 'ADM-1' };

    const result = await controller.create(dto, req);

    expect(result).toEqual({ id: 's1' });
    expect(service.create).toHaveBeenCalledWith(dto, 'u1');
  });

  it('refuses with 401 and does not call the service when the JWT user is absent', () => {
    service.create.mockClear();
    expect(() =>
      controller.create(new CreateStudentWithProfileDto(), requestFixture({})),
    ).toThrow(UnauthorizedException);
    expect(service.create).not.toHaveBeenCalled();
  });
});
