import { BadRequestException, type PipeTransform } from '@nestjs/common';

/**
 * A chain id is a contribution id, a plan key or `profileId:proofKind`. The
 * profile id is institution text, so the bound is length and printable text.
 */
const CHAIN_ID = /^[^\p{Cc}]{1,200}$/u;

export class LmsChainIdPipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    if (typeof value !== 'string' || !CHAIN_ID.test(value))
      throw new BadRequestException('chainId is not a chain id');
    return value;
  }
}
