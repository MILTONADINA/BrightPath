import { describe, expect, it } from 'vitest';
import { parseCSV } from '@/components/onboarding/steps/imports/hooks/classesImportParsers';

describe('class import CSV contract', () => {
  it('preserves the advertised class_teacher_email column', () => {
    const [row] = parseCSV(
      'name,program,capacity,academic_year,class_teacher_email\nForm 1A,Form 1,40,2026,alice@example.com',
    );

    expect(row).toMatchObject({
      name: 'Form 1A',
      class_teacher_email: 'alice@example.com',
    });
  });
});
