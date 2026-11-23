import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { DECORATORS } from '@nestjs/swagger';
import {
  PlatformTransferRequestPageMetaResponseDto,
  PlatformTransferRequestPageResponseDto,
  PlatformTransferRequestRowResponseDto,
} from './dto/transfer-request-response.dto';
import { PlatformTransfersService } from './platform-transfers.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * The review route is tenant-predicated (POST
 * /platform/transfer-requests/:id/review takes `tenant_id`), so the queue that
 * feeds it must state each row's tenant. These assertions hold the declared
 * response schema and the row the service actually returns in the same shape: a
 * row that stops returning `tenant_id`, or a schema that stops declaring it,
 * fails.
 */
const DECLARED = 'swagger/apiModelPropertiesArray';

function declaredProperties(dto: { prototype: object }): string[] {
  const names = Reflect.getMetadata(DECLARED, dto.prototype) as
    string[] | undefined;
  return (names ?? [])
    .map((name) => name.replace(/^:/, ''))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

const transferRow = {
  id: 'request-1',
  tenant_id: '11111111-1111-4111-8111-111111111111',
  from_principal_id: 'from-1',
  to_principal_id: 'to-1',
  reason: 'handover',
  effective_date: new Date('2026-09-01'),
  status: 'pending',
  approved_by: null,
  approved_at: null,
  created_at: new Date('2026-08-17T10:00:00Z'),
  tenants: { name: 'Nairobi Academy' },
  users_principal_transfer_requests_from_principal_idTousers: {
    email: 'from@tag.test',
  },
  users_principal_transfer_requests_to_principal_idTousers: {
    email: 'to@tag.test',
  },
};

describe('platform transfer-request response schema', () => {
  it('declares the tenant that owns the row', () => {
    const properties = declaredProperties(
      PlatformTransferRequestRowResponseDto,
    );
    expect(properties).toContain('tenant_id');

    const meta = Reflect.getMetadata(
      DECORATORS.API_MODEL_PROPERTIES,
      PlatformTransferRequestRowResponseDto.prototype,
      'tenant_id',
    ) as { format?: string; required?: boolean };
    expect(meta.format).toBe('uuid');
    // Swagger treats an absent `required` as required; only an optional or
    // nullable declaration sets it false, which would let an operator submit a
    // review without naming the tenant.
    expect(meta.required).not.toBe(false);
  });

  it('declares the page envelope the list route returns', () => {
    expect(declaredProperties(PlatformTransferRequestPageResponseDto)).toEqual([
      'data',
      'meta',
    ]);
    expect(
      declaredProperties(PlatformTransferRequestPageMetaResponseDto),
    ).toEqual(['hasMore', 'limit', 'nextCursor', 'total']);
  });

  it('returns a row whose every key is declared, including the tenant', async () => {
    const prisma = {
      principal_transfer_requests: {
        findMany: jest.fn().mockResolvedValue([transferRow]),
        count: jest.fn().mockResolvedValue(1),
      },
      profiles: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformTransfersService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    const page = await module
      .get(PlatformTransfersService)
      .getTransferRequests(100, undefined, 'pending');

    expect(page.data[0].tenant_id).toBe('11111111-1111-4111-8111-111111111111');
    expect(Object.keys(page.data[0]).sort()).toEqual(
      declaredProperties(PlatformTransferRequestRowResponseDto),
    );
    expect(page.meta.total).toBe(1);
  });
});
