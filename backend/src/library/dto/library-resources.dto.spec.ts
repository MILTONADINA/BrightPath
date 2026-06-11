import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  GrantResourcePermissionDto,
  LogResourceUsageDto,
  ResourceAccessLevel,
} from './library-resources.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

describe('GrantResourcePermissionDto', () => {
  it('passes with the required fields only', async () => {
    const dto = plainToInstance(GrantResourcePermissionDto, {
      resource_id: UUID,
      access_level: ResourceAccessLevel.VIEW,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('passes with every optional field populated', async () => {
    const dto = plainToInstance(GrantResourcePermissionDto, {
      resource_id: UUID,
      access_level: ResourceAccessLevel.DOWNLOAD,
      user_id: UUID,
      school_id: UUID,
      expires_at: '2026-12-31T00:00:00.000Z',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a non-uuid resource_id', async () => {
    const dto = plainToInstance(GrantResourcePermissionDto, {
      resource_id: 'nope',
      access_level: ResourceAccessLevel.VIEW,
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'resource_id')).toBeDefined();
  });

  it('rejects an unknown access_level', async () => {
    const dto = plainToInstance(GrantResourcePermissionDto, {
      resource_id: UUID,
      access_level: 'superuser',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'access_level')).toBeDefined();
  });

  it('rejects an invalid expires_at date', async () => {
    const dto = plainToInstance(GrantResourcePermissionDto, {
      resource_id: UUID,
      access_level: ResourceAccessLevel.VIEW,
      expires_at: 'not-a-date',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'expires_at')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new GrantResourcePermissionDto()).not.toThrow();
  });
});

describe('LogResourceUsageDto', () => {
  it('accepts an empty payload', async () => {
    const dto = plainToInstance(LogResourceUsageDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('accepts action + object metadata', async () => {
    const dto = plainToInstance(LogResourceUsageDto, {
      action: 'download',
      metadata: { ip: '1.2.3.4' },
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects non-object metadata', async () => {
    const dto = plainToInstance(LogResourceUsageDto, { metadata: 'oops' });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'metadata')).toBeDefined();
  });

  it('rejects a non-string action', async () => {
    const dto = plainToInstance(LogResourceUsageDto, { action: 123 });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'action')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new LogResourceUsageDto()).not.toThrow();
  });
});
