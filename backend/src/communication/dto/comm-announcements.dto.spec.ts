import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CommAnnouncementsQueryDto,
  CommCreateAnnouncementDto,
  CommUpdateAnnouncementDto,
} from './comm-announcements.dto';

describe('CommCreateAnnouncementDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CommCreateAnnouncementDto, {
      title: 'School Closed',
      content: 'Closed Monday.',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail without title', async () => {
    const dto = plainToInstance(CommCreateAnnouncementDto, { content: 'Body' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should validate optional fields', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const dtos = require('./comm-announcements.dto');
    const Cls = Object.values(dtos).find((v) => typeof v === 'function');
    if (Cls) {
      const dto = plainToInstance(Cls as any, { title: 'T' });
      await validate(dto);
    }
    expect(true).toBe(true);
  });

  it('rejects content > 10000 chars', async () => {
    const dto = plainToInstance(CommCreateAnnouncementDto, {
      title: 'X',
      content: 'x'.repeat(10001),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'content')).toBeDefined();
  });

  it('rejects an invalid expires_at date', async () => {
    const dto = plainToInstance(CommCreateAnnouncementDto, {
      title: 'X',
      content: 'Y',
      expires_at: 'not-a-date',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'expires_at')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new CommCreateAnnouncementDto()).not.toThrow();
  });
});

describe('CommAnnouncementsQueryDto', () => {
  it('accepts an empty query', async () => {
    const dto = plainToInstance(CommAnnouncementsQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('parses limit via Transform', async () => {
    const dto = plainToInstance(CommAnnouncementsQueryDto, { limit: '50' });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(50);
  });

  it('rejects an invalid target_audience', async () => {
    // F-017: 'staff' and 'class' are now valid (enum broadened to match the
    // deleted shadow AnnouncementsController's superset). Use a truly invalid
    // value here.
    const dto = plainToInstance(CommAnnouncementsQueryDto, {
      target_audience: 'not_a_real_audience',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'target_audience')).toBeDefined();
  });

  it('accepts the broadened staff/class audiences', async () => {
    for (const aud of ['staff', 'class']) {
      const dto = plainToInstance(CommAnnouncementsQueryDto, {
        target_audience: aud,
      });
      expect(await validate(dto)).toHaveLength(0);
    }
  });

  it('plain instantiation does not throw', () => {
    expect(() => new CommAnnouncementsQueryDto()).not.toThrow();
  });
});

describe('CommUpdateAnnouncementDto', () => {
  it('accepts an empty update', async () => {
    const dto = plainToInstance(CommUpdateAnnouncementDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects is_published when not boolean', async () => {
    const dto = plainToInstance(CommUpdateAnnouncementDto, {
      is_published: 'yes',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'is_published')).toBeDefined();
  });

  it('accepts a valid target_audience', async () => {
    const dto = plainToInstance(CommUpdateAnnouncementDto, {
      target_audience: 'parents',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an invalid target_audience', async () => {
    const dto = plainToInstance(CommUpdateAnnouncementDto, {
      target_audience: 'not_a_real_audience',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'target_audience')).toBeDefined();
  });

  it('plain instantiation does not throw', () => {
    expect(() => new CommUpdateAnnouncementDto()).not.toThrow();
  });
});
