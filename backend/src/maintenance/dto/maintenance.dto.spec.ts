import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateMaintenanceRequestDto,
  UpdateMaintenanceRequestDto,
  CreateFacilityDto,
  UpdateFacilityDto,
  ListRequestsQueryDto,
} from './maintenance.dto';

describe('CreateMaintenanceRequestDto', () => {
  it('passes with valid data', async () => {
    const dto = plainToInstance(CreateMaintenanceRequestDto, {
      title: 'Broken window',
      category: 'glazing',
      priority: 'high',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an invalid priority', async () => {
    const dto = plainToInstance(CreateMaintenanceRequestDto, {
      title: 't',
      category: 'c',
      priority: 'sky-high',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'priority')).toBe(true);
  });

  it('rejects a missing title', async () => {
    const dto = plainToInstance(CreateMaintenanceRequestDto, {
      category: 'c',
      priority: 'low',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'title')).toBe(true);
  });
});

describe('UpdateMaintenanceRequestDto', () => {
  it('passes when empty (all optional)', async () => {
    const dto = plainToInstance(UpdateMaintenanceRequestDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an invalid status', async () => {
    const dto = plainToInstance(UpdateMaintenanceRequestDto, {
      status: 'done',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'status')).toBe(true);
  });

  it('rejects a non-uuid assigned_to', async () => {
    const dto = plainToInstance(UpdateMaintenanceRequestDto, {
      assigned_to: 'not-a-uuid',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'assigned_to')).toBe(true);
  });
});

describe('CreateFacilityDto', () => {
  it('passes with a name only', async () => {
    const dto = plainToInstance(CreateFacilityDto, { name: 'Lab 1' });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an invalid status', async () => {
    const dto = plainToInstance(CreateFacilityDto, {
      name: 'Lab',
      status: 'broken',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'status')).toBe(true);
  });

  it('rejects a negative capacity', async () => {
    const dto = plainToInstance(CreateFacilityDto, {
      name: 'Lab',
      capacity: -1,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'capacity')).toBe(true);
  });
});

describe('UpdateFacilityDto', () => {
  it('passes when empty', async () => {
    const dto = plainToInstance(UpdateFacilityDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an invalid status', async () => {
    const dto = plainToInstance(UpdateFacilityDto, { status: 'x' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'status')).toBe(true);
  });
});

describe('ListRequestsQueryDto', () => {
  it('coerces a string limit to a number', async () => {
    const dto = plainToInstance(ListRequestsQueryDto, { limit: '25' });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(25);
  });

  it('rejects a limit below 1', async () => {
    const dto = plainToInstance(ListRequestsQueryDto, { limit: '0' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });

  it('rejects a limit above the documented maximum of 200', async () => {
    const dto = plainToInstance(ListRequestsQueryDto, { limit: '999999' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });
});
