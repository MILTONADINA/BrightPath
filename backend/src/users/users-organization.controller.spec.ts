import { Test, TestingModule } from '@nestjs/testing';
import { UsersOrganizationController } from './users-organization.controller';
import { UsersOrganizationService } from './users-organization.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('UsersOrganizationController', () => {
  let controller: UsersOrganizationController;

  const mockService = {
    myOrganizationId: jest.fn(),
  };

  const req = { user: { sub: 'user-1' } } as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersOrganizationController],
      providers: [
        { provide: UsersOrganizationService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<UsersOrganizationController>(
      UsersOrganizationController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates to the service with the JWT sub', async () => {
    const result = { organizationId: 'org-9' };
    mockService.myOrganizationId.mockResolvedValue(result);

    await expect(controller.myOrganization(req)).resolves.toBe(result);
    expect(mockService.myOrganizationId).toHaveBeenCalledWith('user-1');
  });
});
