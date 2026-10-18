import { Test, TestingModule } from '@nestjs/testing';
import { MiscHouseholdStudentsController } from './misc-household-students.controller';
import { MiscHouseholdStudentsService } from './misc-household-students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('MiscHouseholdStudentsController', () => {
  let controller: MiscHouseholdStudentsController;
  const service = { linkStudent: jest.fn() };
  const request = {
    user: { sub: 'u1' },
    organizationScope: {
      tenantWide: false,
      organizationIds: ['school-a'],
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MiscHouseholdStudentsController],
      providers: [{ provide: MiscHouseholdStudentsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscHouseholdStudentsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('linkStudent delegates with the household id and student id', () => {
    service.linkStudent.mockReturnValue({ linked: true });
    const dto: any = { studentId: 's1' };
    expect(controller.linkStudent('h1', dto, request as never)).toEqual({
      linked: true,
    });
    expect(service.linkStudent).toHaveBeenCalledWith(
      'u1',
      'h1',
      's1',
      request.organizationScope,
    );
  });
});
