import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateSharedResourceDto,
  GrantResourcePermissionDto,
  ListSharedResourcesQueryDto,
  LogResourceUsageDto,
  ResourceAccessLevel,
} from './library-resources.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

describe('CreateSharedResourceDto', () => {
  it('passes with only the required title', async () => {
    const dto = plainToInstance(CreateSharedResourceDto, { title: 'Notes' });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('passes with every optional field populated', async () => {
    const dto = plainToInstance(CreateSharedResourceDto, {
      title: 'Notes',
      resource_type: 'course_material',
      description: 'desc',
      content: { body: 'x' },
      file_paths: ['t1/a.pdf'],
      tags: ['biology'],
      is_published: true,
      organization_id: UUID,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a client-supplied school_id, which the API no longer accepts', async () => {
    const dto = plainToInstance(CreateSharedResourceDto, {
      title: 'Notes',
      school_id: UUID,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toContain('school_id');
  });

  it('rejects an empty title', async () => {
    const dto = plainToInstance(CreateSharedResourceDto, { title: '' });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('title');
  });

  it('rejects a missing title', async () => {
    const dto = plainToInstance(CreateSharedResourceDto, {
      resource_type: 'x',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'title')).toBeDefined();
  });

  it('rejects non-string tag entries', async () => {
    const dto = plainToInstance(CreateSharedResourceDto, {
      title: 'Notes',
      tags: [1, 2],
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'tags')).toBeDefined();
  });

  it('rejects a non-uuid organization_id', async () => {
    const dto = plainToInstance(CreateSharedResourceDto, {
      title: 'Notes',
      organization_id: 'nope',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'organization_id')).toBeDefined();
  });

  const invalid = async (extra: Record<string, unknown>, prop: string) => {
    const dto = plainToInstance(CreateSharedResourceDto, {
      title: 'Notes',
      ...extra,
    });
    const errors = await validate(dto);
    return errors.find((e) => e.property === prop) !== undefined;
  };

  it('rejects content above the byte bound', async () => {
    expect(
      await invalid({ content: { body: 'x'.repeat(70000) } }, 'content'),
    ).toBe(true);
  });

  it('rejects content nested deeper than the bound', async () => {
    let deep: Record<string, unknown> = { leaf: 1 };
    for (let i = 0; i < 10; i++) deep = { n: deep };
    expect(await invalid({ content: deep }, 'content')).toBe(true);
  });

  it('rejects content with too many entries', async () => {
    const wide = Object.fromEntries(
      Array.from({ length: 600 }, (_, i) => [`k${i}`, 1]),
    );
    expect(await invalid({ content: wide }, 'content')).toBe(true);
  });

  it('rejects array content', async () => {
    expect(await invalid({ content: [1] }, 'content')).toBe(true);
  });

  it('rejects over-long tag entries', async () => {
    expect(await invalid({ tags: ['x'.repeat(61)] }, 'tags')).toBe(true);
  });

  it('rejects over-long file path entries', async () => {
    expect(
      await invalid({ file_paths: ['a/' + 'x'.repeat(520)] }, 'file_paths'),
    ).toBe(true);
  });

  it.each([
    '/etc/passwd',
    '../x.pdf',
    'a/../b.pdf',
    'a/./b.pdf',
    'a\\b.pdf',
    'a\nb.pdf',
    '',
  ])('rejects file path %j', async (p) => {
    expect(await invalid({ file_paths: [p] }, 'file_paths')).toBe(true);
  });

  it('accepts nested relative file paths', async () => {
    expect(
      await invalid({ file_paths: ['t1/s1/a.v2.pdf'] }, 'file_paths'),
    ).toBe(false);
  });
});

describe('ListSharedResourcesQueryDto', () => {
  it('accepts an empty query', async () => {
    const dto = plainToInstance(ListSharedResourcesQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('coerces and accepts a numeric-string limit', async () => {
    const dto = plainToInstance(ListSharedResourcesQueryDto, { limit: '50' });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(50);
  });

  it('rejects a limit above 100', async () => {
    const dto = plainToInstance(ListSharedResourcesQueryDto, { limit: 500 });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'limit')).toBeDefined();
  });
});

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
      expires_at: '2026-12-31T00:00:00.000Z',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('no longer declares school_id (rejected as non-whitelisted)', async () => {
    const dto = plainToInstance(GrantResourcePermissionDto, {
      resource_id: UUID,
      access_level: ResourceAccessLevel.VIEW,
      school_id: UUID,
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.find((e) => e.property === 'school_id')).toBeDefined();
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

  it('accepts an allow-listed action + object metadata', async () => {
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

  it('rejects oversized metadata', async () => {
    const dto = plainToInstance(LogResourceUsageDto, {
      metadata: { blob: 'x'.repeat(5000) },
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'metadata')).toBeDefined();
  });

  it('rejects a non-string action', async () => {
    const dto = plainToInstance(LogResourceUsageDto, { action: 123 });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'action')).toBeDefined();
  });

  it('rejects the reserved ai_invocation action (AI ledger collision guard)', async () => {
    const dto = plainToInstance(LogResourceUsageDto, {
      action: 'ai_invocation',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'action')).toBeDefined();
  });

  it('rejects an arbitrary unknown action', async () => {
    const dto = plainToInstance(LogResourceUsageDto, { action: 'hack' });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'action')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new LogResourceUsageDto()).not.toThrow();
  });
});
