import { Test, TestingModule } from '@nestjs/testing';
import { AcademicEnrollmentCreateController } from './academic-enrollment-create.controller';
import { AcademicEnrollmentCreateService } from './academic-enrollment-create.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { AcademicCreateEnrollmentDto } from './dto/create-enrollment.dto';

describe('AcademicEnrollmentCreateController', () => {
  let controller: AcademicEnrollmentCreateController;

  const mockService = { create: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AcademicEnrollmentCreateController],
      providers: [
        { provide: AcademicEnrollmentCreateService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AcademicEnrollmentCreateController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('create delegates to the service with the JWT sub and dto', async () => {
    const row = { id: 'eh-1', student_id: 's-1', class_id: 'c-1' };
    mockService.create.mockResolvedValue(row);
    const dto: AcademicCreateEnrollmentDto = {
      student_id: 's-1',
      class_id: 'c-1',
    };
    const req = { user: { sub: 'user-1' } } as unknown as AuthenticatedRequest;

    const result = await controller.create(dto, req);

    expect(mockService.create).toHaveBeenCalledWith('user-1', dto);
    expect(result).toBe(row);
  });
});
