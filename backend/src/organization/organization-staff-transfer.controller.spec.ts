import { BadRequestException, NotFoundException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { OrganizationStaffTransferController } from './organization-staff-transfer.controller';
import { OrganizationStaffTransferService } from './organization-staff-transfer.service';
import { TransferStaffSchoolDto } from './dto/transfer-staff-school.dto';
import { transferStaffSchool } from './organization-staff-transfer.helper';

jest.mock('./organization-staff-transfer.helper', () => ({
  transferStaffSchool: jest.fn(),
}));

/**
 * feature-36 FR-017 (BP-STAFF-SCHOOL-TRANSFER-001). Route-level proof that
 * POST /organization/staff-transfers maps the validated body onto the service
 * and answers 404 (not a distinguishable refusal) for a foreign staff member.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const STAFF = '22222222-2222-4222-8222-222222222222';
const DEST = '33333333-3333-4333-8333-333333333333';
const SRC = '44444444-4444-4444-8444-444444444444';

const body = {
  staff_id: STAFF,
  destination_organization_id: DEST,
  expected_organization_id: SRC,
  intent_id: 'intent-route-staff-0001',
};

function build() {
  const service = new OrganizationStaffTransferService({} as never);
  const controller = new OrganizationStaffTransferController(service);
  const req = {
    organizationScope: { tenantWide: false, organizationIds: [SRC, DEST] },
  } as never;
  return { controller, req };
}

describe('FR-017 BP-STAFF-SCHOOL-TRANSFER-001 staff transfer route', () => {
  beforeEach(() => {
    jest.mocked(transferStaffSchool).mockReset();
  });

  it('FR-017 maps the validated body to a sibling transfer scoped to the caller tenant', async () => {
    jest.mocked(transferStaffSchool).mockResolvedValue({
      staffId: STAFF,
      fromOrganizationId: SRC,
      toOrganizationId: DEST,
      replayed: false,
    });
    const { controller, req } = build();
    const dto = plainToInstance(TransferStaffSchoolDto, body);

    const result = await controller.transferStaff(
      { sub: 'actor-1', tenant_id: TENANT } as never,
      dto,
      req,
    );

    expect(result.toOrganizationId).toBe(DEST);
    expect(transferStaffSchool).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        tenantId: TENANT,
        staffId: STAFF,
        destinationOrganizationId: DEST,
        expectedOrganizationId: SRC,
        intentId: 'intent-route-staff-0001',
        actorId: 'actor-1',
        actorScope: { tenantWide: false, organizationIds: [SRC, DEST] },
      }),
    );
  });

  it('FR-017 answers 404 for a staff member outside the caller tenant', async () => {
    jest.mocked(transferStaffSchool).mockResolvedValue(null);
    const { controller, req } = build();
    await expect(
      controller.transferStaff(
        { sub: 'actor-1', tenant_id: TENANT } as never,
        plainToInstance(TransferStaffSchoolDto, body),
        req,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('FR-017 refuses a request with no tenant context before any write', async () => {
    const { controller, req } = build();
    await expect(
      controller.transferStaff(
        { sub: 'actor-1' } as never,
        plainToInstance(TransferStaffSchoolDto, body),
        req,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(transferStaffSchool).not.toHaveBeenCalled();
  });

  it('FR-017 rejects a non-UUID destination and a short intent at the DTO', async () => {
    const dto = plainToInstance(TransferStaffSchoolDto, {
      ...body,
      destination_organization_id: 'not-a-uuid',
      intent_id: 'short',
    });
    const errors = await validate(dto);
    const fields = errors.map((e) => e.property).sort();
    expect(fields).toEqual(['destination_organization_id', 'intent_id']);
  });
});
