import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { NotifyGradeReleaseDto, BulkNotificationItemDto } from './notifications.dto';

describe('NotifyGradeReleaseDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(NotifyGradeReleaseDto, {
      assessmentId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      assessmentName: 'Mid-Term', courseName: 'Math', className: 'F3A',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail without assessmentId', async () => {
    const dto = plainToInstance(NotifyGradeReleaseDto, { assessmentName: 'Test', courseName: 'Math', className: 'F3' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe('BulkNotificationItemDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(BulkNotificationItemDto, {
      tenant_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      user_id: 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
      title: 'Hello', message: 'World',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
