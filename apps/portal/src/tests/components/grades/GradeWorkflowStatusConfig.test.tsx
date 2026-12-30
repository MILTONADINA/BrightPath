import { describe, it, expect } from 'vitest';
import { STATUS_CONFIG, type GradeStatus } from '@/components/grades/GradeWorkflowStatusConfig';

describe('GradeWorkflowStatusConfig', () => {
  it('exports STATUS_CONFIG object', () => {
    expect(STATUS_CONFIG).toBeDefined();
    expect(typeof STATUS_CONFIG).toBe('object');
  });

  it('has draft status', () => {
    expect(STATUS_CONFIG.draft).toBeDefined();
  });

  it('has submitted status', () => {
    expect(STATUS_CONFIG.submitted).toBeDefined();
  });

  it('has the canonical verified status', () => {
    expect(STATUS_CONFIG.verified).toBeDefined();
  });

  it('has released status', () => {
    expect(STATUS_CONFIG.released).toBeDefined();
  });

  it('draft has label Draft', () => {
    expect(STATUS_CONFIG.draft.label).toBe('Draft');
  });

  it('submitted has label Submitted', () => {
    expect(STATUS_CONFIG.submitted.label).toBe('Submitted');
  });

  it('verified has a truthful label', () => {
    expect(STATUS_CONFIG.verified.label).toBe('HOD Verified');
  });

  it('released has label Released', () => {
    expect(STATUS_CONFIG.released.label).toBe('Released');
  });

  it('each status has color property', () => {
    const statuses: GradeStatus[] = ['draft', 'submitted', 'verified', 'released'];
    statuses.forEach((s) => {
      expect(STATUS_CONFIG[s].color).toBeTruthy();
    });
  });

  it('each status has icon property', () => {
    const statuses: GradeStatus[] = ['draft', 'submitted', 'verified', 'released'];
    statuses.forEach((s) => {
      expect(STATUS_CONFIG[s].icon).toBeDefined();
    });
  });

  it('each status has description', () => {
    const statuses: GradeStatus[] = ['draft', 'submitted', 'verified', 'released'];
    statuses.forEach((s) => {
      expect(typeof STATUS_CONFIG[s].description).toBe('string');
      expect(STATUS_CONFIG[s].description.length).toBeGreaterThan(0);
    });
  });

  it('draft description mentions grades being entered', () => {
    expect(STATUS_CONFIG.draft.description).toMatch(/Grades being entered/i);
  });

  it('submitted description mentions HOD', () => {
    expect(STATUS_CONFIG.submitted.description).toMatch(/HOD/i);
  });

  it('STATUS_CONFIG defines exactly the four canonical workflow states and no others', () => {
    const statuses: GradeStatus[] = ['draft', 'submitted', 'verified', 'released'];
    expect(Object.keys(STATUS_CONFIG).sort()).toEqual([...statuses].sort());
  });
});
