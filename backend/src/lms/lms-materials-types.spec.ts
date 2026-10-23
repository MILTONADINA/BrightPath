import { MATERIAL_DETAIL_CAP, MATERIAL_PAGE_CAP } from './lms-materials-types';
import {
  DEFAULT_MATERIAL_PAGE,
  parseMaterialPage,
} from './material-page.helper';
import { BadRequestException } from '@nestjs/common';

describe('material list paging', () => {
  it('never allows more than 100 rows per page', () => {
    expect(MATERIAL_PAGE_CAP).toBe(100);
    expect(MATERIAL_DETAIL_CAP).toBe(100);
    expect(DEFAULT_MATERIAL_PAGE).toEqual({ skip: 0, take: 100 });
  });

  it('turns page and limit into skip/take', () => {
    expect(parseMaterialPage()).toEqual({ skip: 0, take: 100 });
    expect(parseMaterialPage('3', '25')).toEqual({ skip: 50, take: 25 });
    expect(parseMaterialPage('', '')).toEqual({ skip: 0, take: 100 });
  });

  it.each([
    ['0', '10'],
    ['-1', '10'],
    ['1.5', '10'],
    ['abc', '10'],
    ['100001', '10'],
    ['1', '0'],
    ['1', '101'],
    ['1', 'x'],
  ])('rejects page=%s limit=%s', (page, limit) => {
    expect(() => parseMaterialPage(page, limit)).toThrow(BadRequestException);
  });
});
