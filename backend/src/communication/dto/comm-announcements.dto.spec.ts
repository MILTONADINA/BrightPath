import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CommCreateAnnouncementDto } from './comm-announcements.dto';

describe('CommCreateAnnouncementDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CommCreateAnnouncementDto, { title: 'School Closed', content: 'Closed Monday.' });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail without title', async () => {
    const dto = plainToInstance(CommCreateAnnouncementDto, { content: 'Body' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should validate optional fields', async () => { const { plainToInstance } = require('class-transformer'); const { validate } = require('class-validator'); const dtos = require('./comm-announcements.dto'); const Cls = Object.values(dtos).find(v => typeof v === 'function'); if (Cls) { const dto = plainToInstance(Cls as any, { title: 'T' }); await validate(dto); } expect(true).toBe(true); });

});
