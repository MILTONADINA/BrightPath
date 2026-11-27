import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { RELEASE_PROFILE_ID_PATTERN } from './dto/release-activation.dto';

/** Profile ids are closed catalogue identifiers, never free text. */
@Injectable()
export class ReleaseProfileIdPipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    if (typeof value !== 'string' || !RELEASE_PROFILE_ID_PATTERN.test(value)) {
      throw new BadRequestException('Invalid release profile id');
    }
    return value;
  }
}
