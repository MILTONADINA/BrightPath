import { describe, it, expect } from 'vitest';
import {
  GENDER_OPTIONS,
  GUARDIAN_RELATIONSHIPS,
  GUARDIAN_TITLES,
  BLOOD_GROUP_OPTIONS,
  GENOTYPE_OPTIONS,
} from '@/lib/constants/people';

describe('people constants', () => {
  // ------------------------------------------------------------------ GENDER_OPTIONS
  describe('GENDER_OPTIONS', () => {
    it('is an array with 3 options', () => {
      expect(GENDER_OPTIONS.length).toBe(3);
    });

    it('contains male, female, other', () => {
      const values = GENDER_OPTIONS.map((g) => g.value);
      expect(values).toContain('male');
      expect(values).toContain('female');
      expect(values).toContain('other');
    });

    it('every entry has value and label', () => {
      expect(GENDER_OPTIONS.length).toBeGreaterThan(0);
      for (const option of GENDER_OPTIONS) {
        expect(typeof option.value).toBe('string');
        expect(typeof option.label).toBe('string');
      }
    });
  });

  // ------------------------------------------------------------------ GUARDIAN_RELATIONSHIPS
  describe('GUARDIAN_RELATIONSHIPS', () => {
    it('is an array', () => {
      expect(Array.isArray(GUARDIAN_RELATIONSHIPS)).toBe(true);
    });

    it('contains father and mother', () => {
      const values = GUARDIAN_RELATIONSHIPS.map((r) => r.value);
      expect(values).toContain('father');
      expect(values).toContain('mother');
    });

    it('contains guardian, uncle, aunt', () => {
      const values = GUARDIAN_RELATIONSHIPS.map((r) => r.value);
      expect(values).toContain('guardian');
      expect(values).toContain('uncle');
      expect(values).toContain('aunt');
    });

    it('contains grandfather, grandmother, sibling, other', () => {
      const values = GUARDIAN_RELATIONSHIPS.map((r) => r.value);
      expect(values).toContain('grandfather');
      expect(values).toContain('grandmother');
      expect(values).toContain('sibling');
      expect(values).toContain('other');
    });

    it('has 9 relationships', () => {
      expect(GUARDIAN_RELATIONSHIPS.length).toBe(9);
    });

    it('every entry has value and label', () => {
      expect(GUARDIAN_RELATIONSHIPS.length).toBeGreaterThan(0);
      for (const rel of GUARDIAN_RELATIONSHIPS) {
        expect(typeof rel.value).toBe('string');
        expect(typeof rel.label).toBe('string');
        expect(rel.value.length).toBeGreaterThan(0);
      }
    });
  });

  // ------------------------------------------------------------------ GUARDIAN_TITLES
  describe('GUARDIAN_TITLES', () => {
    it('contains Mr, Mrs, Ms', () => {
      const values = GUARDIAN_TITLES.map((t) => t.value);
      expect(values).toContain('Mr');
      expect(values).toContain('Mrs');
      expect(values).toContain('Ms');
    });

    it('contains Dr and Prof', () => {
      const values = GUARDIAN_TITLES.map((t) => t.value);
      expect(values).toContain('Dr');
      expect(values).toContain('Prof');
    });

    it('contains Rev', () => {
      const values = GUARDIAN_TITLES.map((t) => t.value);
      expect(values).toContain('Rev');
    });

    it('has 6 titles', () => {
      expect(GUARDIAN_TITLES.length).toBe(6);
    });

    it('every entry has value and label', () => {
      expect(GUARDIAN_TITLES.length).toBeGreaterThan(0);
      for (const title of GUARDIAN_TITLES) {
        expect(typeof title.value).toBe('string');
        expect(typeof title.label).toBe('string');
      }
    });
  });

  // ------------------------------------------------------------------ BLOOD_GROUP_OPTIONS
  describe('BLOOD_GROUP_OPTIONS', () => {
    it('has 8 blood groups', () => {
      expect(BLOOD_GROUP_OPTIONS.length).toBe(8);
    });

    it('contains A+, A-, B+, B-', () => {
      const values = BLOOD_GROUP_OPTIONS.map((b) => b.value);
      expect(values).toContain('A+');
      expect(values).toContain('A-');
      expect(values).toContain('B+');
      expect(values).toContain('B-');
    });

    it('contains AB+, AB-, O+, O-', () => {
      const values = BLOOD_GROUP_OPTIONS.map((b) => b.value);
      expect(values).toContain('AB+');
      expect(values).toContain('AB-');
      expect(values).toContain('O+');
      expect(values).toContain('O-');
    });

    it('label matches value for each blood group', () => {
      expect(BLOOD_GROUP_OPTIONS.length).toBeGreaterThan(0);
      for (const bg of BLOOD_GROUP_OPTIONS) {
        expect(bg.label).toBe(bg.value);
      }
    });
  });

  // ------------------------------------------------------------------ GENOTYPE_OPTIONS
  describe('GENOTYPE_OPTIONS', () => {
    it('has 5 genotypes', () => {
      expect(GENOTYPE_OPTIONS.length).toBe(5);
    });

    it('contains AA and AS', () => {
      const values = GENOTYPE_OPTIONS.map((g) => g.value);
      expect(values).toContain('AA');
      expect(values).toContain('AS');
    });

    it('contains AC, SS, SC', () => {
      const values = GENOTYPE_OPTIONS.map((g) => g.value);
      expect(values).toContain('AC');
      expect(values).toContain('SS');
      expect(values).toContain('SC');
    });

    it('label matches value for each genotype', () => {
      expect(GENOTYPE_OPTIONS.length).toBeGreaterThan(0);
      for (const genotype of GENOTYPE_OPTIONS) {
        expect(genotype.label).toBe(genotype.value);
      }
    });

    it('all values are uppercase 2-character strings', () => {
      expect(GENOTYPE_OPTIONS.length).toBeGreaterThan(0);
      for (const g of GENOTYPE_OPTIONS) {
        expect(g.value).toMatch(/^[A-Z]{2}$/);
      }
    });
  });
});
