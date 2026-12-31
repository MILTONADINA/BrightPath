import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

/** A record id, a plan key or `profile:proofKind`: bounded printable text. */
const CHAIN_ID = /^[^\p{Cc}]{1,256}$/u;

@Injectable()
export class LmsGovernedChainIdPipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    if (typeof value !== 'string' || !CHAIN_ID.test(value)) {
      throw new BadRequestException('Invalid record chain id');
    }
    return value;
  }
}
