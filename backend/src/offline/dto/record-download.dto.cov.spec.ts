import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { RecordDownloadDto } from './record-download.dto';

const check = (plain: object) =>
  validate(plainToInstance(RecordDownloadDto, plain));

describe('RecordDownloadDto', () => {
  it('accepts an empty body and an object device_info', async () => {
    expect(await check({})).toEqual([]);
    expect(
      await check({ device_info: { os: 'android', ram_mb: 2048 } }),
    ).toEqual([]);
  });

  it('rejects a non-object device_info', async () => {
    for (const bad of ['android', 5, ['x'] as unknown]) {
      const errors = await check({ device_info: bad });
      expect(errors).toHaveLength(1);
      expect(errors[0].property).toBe('device_info');
      expect(errors[0].constraints).toHaveProperty('isObject');
    }
  });
});
