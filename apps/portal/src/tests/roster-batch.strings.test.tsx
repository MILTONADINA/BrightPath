import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { useRosterBatchStrings } from '@/pages/students/roster-batch/roster-batch.strings';

const i18n = createInstance();
await i18n.init({ lng: 'en', resources: {}, initImmediate: false });
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
);

describe('roster-batch count agreement', () => {
  it.each([
    [0, 'learners were', 'need', 'rows', 'characters'],
    [1, 'learner was', 'needs', 'row', 'character'],
    [3, 'learners were', 'need', 'rows', 'characters'],
  ])('renders count %i correctly', (count, learners, need, rows, characters) => {
    const { result } = renderHook(useRosterBatchStrings, { wrapper });
    const t = result.current;
    expect(t('rowCount', { count, max: count })).toBe(`${count} of ${count} ${rows}`);
    expect(t('tooManyRows', { max: count })).toBe(`A batch holds at most ${count} ${count === 1 ? 'learner' : 'learners'}.`);
    expect(t('removeExtraRows', { extra: count })).toBe(`Remove ${count} ${rows} or split the roster.`);
    expect(t('findingTooLong', { row: 1, field: 'Name', max: count })).toBe(`Row 1: Name is longer than ${count} ${characters}.`);
    expect(t('validatedBody', { ready: 3, attention: count })).toBe(`3 ready to save, ${count} ${need} attention.`);
    expect(t('processing', { done: 0, total: count })).toBe(`Processed 0 of ${count} ${count === 1 ? 'learner' : 'learners'}`);
    expect(t('resumeOfferBody', { done: count, total: count })).toBe(`${count} of ${count} ${learners} processed before the page was reloaded.`);
    expect(t('successTitle', { total: count })).toBe(count === 1 ? '1 learner was saved.' : `All ${count} learners were saved.`);
    expect(t('failuresTitle', { saved: 3, attention: count })).toBe(`3 saved, ${count} ${need} attention`);
    expect(t('failuresBody', { attention: count })).toBe(`${count} ${learners} not saved. Fix them and add them again;`);
    expect(t('savedSafeBody', { saved: count })).toBe(`the other ${count} ${count === 1 ? 'is' : 'are'} safe.`);
    expect(t('cancelledBody', { saved: count })).toBe(`${count} ${learners} saved before you stopped. They stay saved.`);
    expect(t('moreFindings', { count })).toBe(`and ${count} more`);
    expect(t('findingColumns', { row: 1, found: count })).toBe(`Line 1: expected 4 or 5 columns, found ${count}. Extra data is not accepted.`);
  });

  it('uses i18next plural keys and keeps independent counts separate', async () => {
    const translated = createInstance();
    await translated.init({ lng: 'en', resources: { en: { pages: { rosterBatch: {
      failuresTitle_one: '{saved} saved; {attention} needs review',
      failuresTitle_other: '{saved} saved; {attention} need review',
    } } } } });
    const { result } = renderHook(useRosterBatchStrings, {
      wrapper: ({ children }) => <I18nextProvider i18n={translated}>{children}</I18nextProvider>,
    });
    expect(result.current('failuresTitle', { saved: 3, attention: 1 })).toBe('3 saved; 1 needs review');
    expect(result.current('failuresTitle', { saved: 1, attention: 3 })).toBe('1 saved; 3 need review');
    expect(result.current('rowCount', { count: 1, max: 1500 })).toBe('1 of 1,500 rows');
    expect(result.current('resumeOfferBody', { done: 1, total: 3 })).toBe('1 of 3 learners were processed before the page was reloaded.');
  });
});
