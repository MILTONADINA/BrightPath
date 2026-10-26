import { MATERIAL_PAGE_CAP } from './lms-materials-types';
import { MaterialPageQueryDto } from './dto/material-page-query.dto';

/** Offset page of a material list: `take` is never above MATERIAL_PAGE_CAP. */
export interface MaterialPage {
  skip: number;
  take: number;
}

export const DEFAULT_MATERIAL_PAGE: MaterialPage = {
  skip: 0,
  take: MATERIAL_PAGE_CAP,
};

/** Turn the already-validated query DTO (see MaterialPageQueryDto) into skip/take. */
export function toMaterialPage(query: MaterialPageQueryDto): MaterialPage {
  const take = query.limit ?? MATERIAL_PAGE_CAP;
  return { skip: ((query.page ?? 1) - 1) * take, take };
}
