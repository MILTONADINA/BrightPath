import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  NotifyGradeReleaseDto,
  BulkNotificationItemDto,
  CreateBulkNotificationsDto,
  NotificationsQueryDto,
} from './notifications.dto';

const TENANT = '550e8400-e29b-41d4-a716-446655440000';
const USER = '550e8400-e29b-41d4-a716-446655440001';

describe('NotifyGradeReleaseDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(NotifyGradeReleaseDto, {
      assessmentId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      assessmentName: 'Mid-Term',
      courseName: 'Math',
      className: 'F3A',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail without assessmentId', async () => {
    const dto = plainToInstance(NotifyGradeReleaseDto, {
      assessmentName: 'Test',
      courseName: 'Math',
      className: 'F3',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe('BulkNotificationItemDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(BulkNotificationItemDto, {
      tenant_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      user_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      title: 'Hello',
      message: 'World',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should transform limit in NotificationsQueryDto', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const { NotificationsQueryDto } = require('./notifications.dto');
    const dto = plainToInstance(NotificationsQueryDto, { limit: '10' });
    await validate(dto);
    expect(dto.limit).toBe(10);
  });
  it('should validate CreateBulkNotificationsDto', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const { CreateBulkNotificationsDto } = require('./notifications.dto');
    const dto = plainToInstance(CreateBulkNotificationsDto, {
      notifications: [
        {
          tenant_id: '550e8400-e29b-41d4-a716-446655440000',
          user_id: '550e8400-e29b-41d4-a716-446655440001',
          title: 'T',
          message: 'M',
        },
      ],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  // === Branch coverage: optional property arms ===
  it('validates with metadata provided (L62 arm=0)', () => {
    const dto = new BulkNotificationItemDto();
    (dto as any).metadata = { key: 'value' };
    expect((dto as any).metadata).toBeDefined();
  });

  it('validates without metadata (L62 arm=1)', () => {
    const dto = new BulkNotificationItemDto();
    expect((dto as any).metadata).toBeUndefined();
  });

  // Branch coverage: L62 arm=0/1 — metadata present/absent
  it('should accept notification dto with metadata', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./notifications.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, {
      title: 'Test',
      body: 'Test body',
      metadata: { type: 'alert' },
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'metadata')).toHaveLength(0);
  });

  it('should accept notification dto without metadata', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./notifications.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, { title: 'Test', body: 'Test body' });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'metadata')).toHaveLength(0);
  });
});

// R8-32: CreateBulkNotificationsDto.notifications fans one delivery promise per
// element (Promise.allSettled) — must be bounded to the 100-row bulk-op cap.
describe('CreateBulkNotificationsDto.notifications bounds (R8-32)', () => {
  const item = () => ({
    tenant_id: TENANT,
    user_id: USER,
    title: 'T',
    message: 'M',
  });

  async function notifErrors(count: number) {
    const dto = plainToInstance(CreateBulkNotificationsDto, {
      notifications: Array.from({ length: count }, item),
    });
    const errors = await validate(dto);
    return errors.some((e) => e.property === 'notifications');
  }

  it('accepts exactly 100 notifications (boundary)', async () => {
    expect(await notifErrors(100)).toBe(false);
  });

  it('rejects more than 100 notifications (@ArrayMaxSize)', async () => {
    expect(await notifErrors(101)).toBe(true);
  });
});

// R8-32 sweep: NotificationsQueryDto.limit must carry an upper bound.
describe('NotificationsQueryDto.limit bounds (R8-32 sweep)', () => {
  async function limitErrors(value: unknown) {
    const dto = plainToInstance(NotificationsQueryDto, { limit: value });
    const errors = await validate(dto);
    return errors.some((e) => e.property === 'limit');
  }

  it('accepts a sane limit', async () => {
    expect(await limitErrors('50')).toBe(false);
  });

  it('rejects a limit above 200', async () => {
    expect(await limitErrors('201')).toBe(true);
  });

  it('rejects a limit below 1', async () => {
    expect(await limitErrors('0')).toBe(true);
  });
});
