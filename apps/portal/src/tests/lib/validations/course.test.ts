import { describe, it, expect } from 'vitest';
import { courseSchema } from '@/lib/validations/course';

describe('courseSchema', () => {
  const validCourse = {
    code: 'MATH101',
    name: 'Introduction to Mathematics',
  };

  it('accepts a minimal valid course', () => {
    expect(() => courseSchema.parse(validCourse)).not.toThrow();
  });

  it('accepts a fully populated course', () => {
    expect(() =>
      courseSchema.parse({
        ...validCourse,
        program: 'Science',
        department: 'Mathematics',
        credits: 3,
        description: 'Foundational mathematics course.',
      })
    ).not.toThrow();
  });

  describe('code field', () => {
    it('rejects code shorter than 2 characters', () => {
      expect(() => courseSchema.parse({ ...validCourse, code: 'A' })).toThrow();
    });

    it('rejects code longer than 20 characters', () => {
      expect(() =>
        courseSchema.parse({ ...validCourse, code: 'A'.repeat(21) })
      ).toThrow();
    });

    it('rejects lowercase letters in code', () => {
      expect(() => courseSchema.parse({ ...validCourse, code: 'math101' })).toThrow();
    });

    it('rejects spaces in code', () => {
      expect(() => courseSchema.parse({ ...validCourse, code: 'MATH 101' })).toThrow();
    });

    it('accepts codes with uppercase, numbers, and hyphens', () => {
      expect(() => courseSchema.parse({ ...validCourse, code: 'CS-101' })).not.toThrow();
      expect(() => courseSchema.parse({ ...validCourse, code: 'MATH101' })).not.toThrow();
    });
  });

  describe('name field', () => {
    it('rejects name shorter than 2 characters', () => {
      expect(() => courseSchema.parse({ ...validCourse, name: 'M' })).toThrow();
    });

    it('rejects name longer than 200 characters', () => {
      expect(() =>
        courseSchema.parse({ ...validCourse, name: 'A'.repeat(201) })
      ).toThrow();
    });

    it('accepts names with spaces and mixed case', () => {
      expect(() =>
        courseSchema.parse({ ...validCourse, name: 'Advanced Biology Part 2' })
      ).not.toThrow();
    });
  });

  describe('credits field', () => {
    it('accepts credits between 0 and 20', () => {
      expect(() => courseSchema.parse({ ...validCourse, credits: 0 })).not.toThrow();
      expect(() => courseSchema.parse({ ...validCourse, credits: 20 })).not.toThrow();
    });

    it('rejects negative credits', () => {
      expect(() => courseSchema.parse({ ...validCourse, credits: -1 })).toThrow();
    });

    it('rejects credits over 20', () => {
      expect(() => courseSchema.parse({ ...validCourse, credits: 21 })).toThrow();
    });

    it('is optional', () => {
      expect(() => courseSchema.parse({ ...validCourse })).not.toThrow();
    });
  });

  describe('description field', () => {
    it('is optional', () => {
      expect(() => courseSchema.parse(validCourse)).not.toThrow();
    });

    it('rejects descriptions over 1000 characters', () => {
      expect(() =>
        courseSchema.parse({ ...validCourse, description: 'a'.repeat(1001) })
      ).toThrow();
    });

    it('accepts empty string', () => {
      expect(() => courseSchema.parse({ ...validCourse, description: '' })).not.toThrow();
    });
  });

  it('trims whitespace from code and name', () => {
    const result = courseSchema.parse({ code: '  CS101  ', name: '  Computer Science  ' });
    expect(result.code).toBe('CS101');
    expect(result.name).toBe('Computer Science');
  });
});
