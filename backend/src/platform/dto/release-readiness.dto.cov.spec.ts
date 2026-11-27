import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import {
  SurfaceContractsReleaseHealthIdentityDto,
  SurfaceContractsSystemHealthResponseDto,
} from './release-readiness.dto';

describe('release health identity thunk', () => {
  it('resolves the nested release identity', () => {
    const meta = Reflect.getMetadata(
      'swagger/apiModelProperties',
      SurfaceContractsSystemHealthResponseDto.prototype,
      'release',
    ) as { type?: () => unknown };
    expect(meta.type?.()).toBe(SurfaceContractsReleaseHealthIdentityDto);
    const dto = plainToInstance(SurfaceContractsSystemHealthResponseDto, {
      release: { version: '1' },
    });
    expect(dto.release).toBeInstanceOf(
      SurfaceContractsReleaseHealthIdentityDto,
    );
  });
});
