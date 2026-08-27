import type { RoleScopedRequest } from '../auth/roles.guard';
import { FeeStructuresService } from './fee-structures.service';
import { FinanceFeeStructuresController } from './finance-fee-structures.controller';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

const organizationScope = {
  tenantWide: false,
  organizationIds: ['55555555-5555-4555-8555-555555555555'],
};
const request = {
  user: { sub: 'user-1', tenant_id: 'tenant-1' },
  organizationScope,
} as unknown as RoleScopedRequest;

describe('FinanceFeeStructuresController organization scope', () => {
  const fees = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  } as unknown as jest.Mocked<FeeStructuresService>;
  const controller = new FinanceFeeStructuresController(fees);

  afterEach(() => jest.clearAllMocks());

  it('threads the authorizing role-row scope through every fee operation', async () => {
    await controller.createFeeStructure(request, { name: 'Fee' } as any);
    expect(fees.create).toHaveBeenCalledWith(
      'user-1',
      { name: 'Fee' },
      organizationScope,
      'tenant-1',
    );

    await controller.findAllFeeStructures(request, {
      limit: 20,
      after: 'cursor',
    });
    expect(fees.findAll).toHaveBeenCalledWith(
      'user-1',
      undefined,
      undefined,
      { limit: 20, after: 'cursor' },
      organizationScope,
      'tenant-1',
    );

    await controller.findOneFeeStructure(request, 'fee-1');
    expect(fees.findOne).toHaveBeenCalledWith(
      'user-1',
      'fee-1',
      organizationScope,
      'tenant-1',
    );

    await controller.updateFeeStructure(request, 'fee-1', {
      amount: '10.00',
    });
    expect(fees.update).toHaveBeenCalledWith(
      'user-1',
      'fee-1',
      { amount: '10.00' },
      organizationScope,
      'tenant-1',
    );

    await controller.removeFeeStructure(request, 'fee-1');
    expect(fees.remove).toHaveBeenCalledWith(
      'user-1',
      'fee-1',
      organizationScope,
      'tenant-1',
    );
  });

  it.each([
    'createFeeStructure',
    'findAllFeeStructures',
    'findOneFeeStructure',
    'updateFeeStructure',
    'removeFeeStructure',
  ] as const)('preserves FINANCE and BURSAR reachability on %s', (handler) => {
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        FinanceFeeStructuresController.prototype[handler],
      ),
    ).toEqual(expect.arrayContaining([UserRole.FINANCE, UserRole.BURSAR]));
  });
});
