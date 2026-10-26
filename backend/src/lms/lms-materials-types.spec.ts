import { MATERIAL_DETAIL_CAP, MATERIAL_PAGE_CAP } from './lms-materials-types';
import { DEFAULT_MATERIAL_PAGE, toMaterialPage } from './material-page.helper';

describe('material list paging', () => {
  it('never allows more than 100 rows per page', () => {
    expect(MATERIAL_PAGE_CAP).toBe(100);
    expect(MATERIAL_DETAIL_CAP).toBe(100);
    expect(DEFAULT_MATERIAL_PAGE).toEqual({ skip: 0, take: 100 });
  });

  it('turns the validated page and limit into skip/take', () => {
    expect(toMaterialPage({})).toEqual({ skip: 0, take: 100 });
    expect(toMaterialPage({ page: 3, limit: 25 })).toEqual({
      skip: 50,
      take: 25,
    });
  });
});
