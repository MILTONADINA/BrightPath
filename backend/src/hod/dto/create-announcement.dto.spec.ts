import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateHodAnnouncementDto,
  HOD_ANNOUNCEMENT_AUDIENCES,
} from './create-announcement.dto';

// R27-03: title/content/target_audience are written verbatim into a single
// announcements row. title is bounded at 200, content at 10000, and
// target_audience must be one of the read-side allowlist
// (['all', 'staff', 'students']) so a row cannot carry an oversized payload or a
// silently non-matching audience.
describe('CreateHodAnnouncementDto bounds (R27-03)', () => {
  const valid = {
    title: 'Term update',
    content: 'Classes resume Monday.',
    target_audience: 'all',
  };

  it('passes with valid bounded input', async () => {
    const dto = plainToInstance(CreateHodAnnouncementDto, valid);
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a title over the 200-char cap (@MaxLength)', async () => {
    const dto = plainToInstance(CreateHodAnnouncementDto, {
      ...valid,
      title: 'x'.repeat(201),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'title')).toBe(true);
  });

  it('accepts a title at the 200-char boundary', async () => {
    const dto = plainToInstance(CreateHodAnnouncementDto, {
      ...valid,
      title: 'x'.repeat(200),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'title')).toBe(false);
  });

  it('rejects content over the 10000-char cap (@MaxLength)', async () => {
    const dto = plainToInstance(CreateHodAnnouncementDto, {
      ...valid,
      content: 'y'.repeat(10001),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'content')).toBe(true);
  });

  it('accepts content at the 10000-char boundary', async () => {
    const dto = plainToInstance(CreateHodAnnouncementDto, {
      ...valid,
      content: 'y'.repeat(10000),
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'content')).toBe(false);
  });

  it('rejects an out-of-allowlist target_audience (@IsIn)', async () => {
    const dto = plainToInstance(CreateHodAnnouncementDto, {
      ...valid,
      target_audience: 'parents',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'target_audience')).toBe(true);
  });

  it.each([...HOD_ANNOUNCEMENT_AUDIENCES])(
    'accepts allowlisted target_audience %s',
    async (audience) => {
      const dto = plainToInstance(CreateHodAnnouncementDto, {
        ...valid,
        target_audience: audience,
      });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'target_audience')).toBe(false);
    },
  );

  it('rejects non-string fields', async () => {
    const dto = plainToInstance(CreateHodAnnouncementDto, {
      title: 123,
      content: 456,
      target_audience: 789,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'title')).toBe(true);
    expect(errors.some((e) => e.property === 'content')).toBe(true);
    expect(errors.some((e) => e.property === 'target_audience')).toBe(true);
  });
});
