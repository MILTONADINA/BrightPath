import { BadRequestException } from '@nestjs/common';
import { MATERIAL_PAGE_CAP } from './lms-materials-types';

/** Offset page of a material list: `take` is never above MATERIAL_PAGE_CAP. */
export interface MaterialPage {
  skip: number;
  take: number;
}

export const DEFAULT_MATERIAL_PAGE: MaterialPage = {
  skip: 0,
  take: MATERIAL_PAGE_CAP,
};

const MAX_PAGE = 100000;

function positiveInt(raw: string | undefined, name: string, max: number) {
  if (raw === undefined || raw === '') return undefined;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > max) {
    throw new BadRequestException(
      `${name} must be an integer between 1 and ${max}`,
    );
  }
  return n;
}

/** Validate `page` (1-based) and `limit` (1..MATERIAL_PAGE_CAP) query values. */
export function parseMaterialPage(page?: string, limit?: string): MaterialPage {
  const take =
    positiveInt(limit, 'limit', MATERIAL_PAGE_CAP) ?? MATERIAL_PAGE_CAP;
  const pageNo = positiveInt(page, 'page', MAX_PAGE) ?? 1;
  return { skip: (pageNo - 1) * take, take };
}
