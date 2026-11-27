import { BadRequestException } from '@nestjs/common';
import { ReleaseProfileIdPipe } from './release-profile-id.pipe';
import { RELEASE_PROFILE_ID_PATTERN } from './dto/release-activation.dto';

describe('ReleaseProfileIdPipe', () => {
  const pipe = new ReleaseProfileIdPipe();

  it('passes through an id matching the closed catalogue pattern', () => {
    expect(pipe.transform('ZA_PRIMARY_V1')).toBe('ZA_PRIMARY_V1');
    expect(RELEASE_PROFILE_ID_PATTERN.test('ZA_PRIMARY_V1')).toBe(true);
  });

  it.each([
    [undefined],
    [null],
    [42],
    [{}],
    [''],
    ['has space/../x'],
    ['<script>'],
    ['lowercase'],
    ['AB'],
  ])('rejects %p', (value) => {
    expect(() => pipe.transform(value)).toThrow(
      new BadRequestException('Invalid release profile id'),
    );
  });
});
