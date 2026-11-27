import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { LocalePolicySubjectListQueryDto } from './locale-policy-subject.dto';

describe('locale policy subject list query', () => {
  it('treats the string true as include_history', () => {
    expect(
      plainToInstance(LocalePolicySubjectListQueryDto, {
        include_history: 'true',
      }).include_history,
    ).toBe(true);
    expect(
      plainToInstance(LocalePolicySubjectListQueryDto, {
        include_history: 'false',
      }).include_history,
    ).toBe(false);
  });
});
