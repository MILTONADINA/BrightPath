/**
 * Tests for lib/features/featureRegistry.ts
 *
 * Tests FEATURE_REGISTRY, getFeature, getFeaturesByCategory, isFeatureAllowedForRole.
 * Pure data module — no mocks required.
 */

import { describe, it, expect } from 'vitest';
import {
  FEATURE_REGISTRY,
  getFeature,
  getFeaturesByCategory,
  isFeatureAllowedForRole,
} from '@/lib/features/featureRegistry';

describe('featureRegistry', () => {
  // ========== FEATURE_REGISTRY ==========
  describe('FEATURE_REGISTRY', () => {
    it('contains core.dashboard feature', () => {
      expect(FEATURE_REGISTRY['core.dashboard']).toBeDefined();
    });

    it('every entry has required fields', () => {
      expect(Object.entries(FEATURE_REGISTRY).length).toBeGreaterThan(0);
      for (const [id, def] of Object.entries(FEATURE_REGISTRY)) {
        expect(def.feature_id, `feature_id missing for ${id}`).toBe(id);
        expect(def.label, `label missing for ${id}`).toBeTruthy();
        expect(def.description, `description missing for ${id}`).toBeTruthy();
        expect(def.category, `category missing for ${id}`).toBeTruthy();
        expect(Array.isArray(def.roles_allowed), `roles_allowed not array for ${id}`).toBe(true);
      }
    });

    it('core.dashboard allows all main roles', () => {
      const def = FEATURE_REGISTRY['core.dashboard'];
      expect(def.roles_allowed).toContain('owner');
      expect(def.roles_allowed).toContain('teacher');
      expect(def.roles_allowed).toContain('student');
    });

    it('attendance.mark is restricted to principal, admin, teacher', () => {
      const def = FEATURE_REGISTRY['attendance.mark'];
      expect(def.roles_allowed).toContain('teacher');
      expect(def.roles_allowed).not.toContain('student');
      expect(def.roles_allowed).not.toContain('parent');
    });

    it('group-only features have group_only:true', () => {
      expect(FEATURE_REGISTRY['group.cross-school-directory'].group_only).toBe(true);
      expect(FEATURE_REGISTRY['group.analytics'].group_only).toBe(true);
    });

    it('AI features have processing field', () => {
      expect(FEATURE_REGISTRY['ai.summaries.micro'].processing).toBeDefined();
      expect(FEATURE_REGISTRY['ai.ocr.marks'].processing).toBe('local');
    });

    it('finance features are restricted to finance/admin roles', () => {
      const def = FEATURE_REGISTRY['finance.invoices'];
      expect(def.roles_allowed).toContain('finance');
      expect(def.roles_allowed).not.toContain('student');
    });
  });

  // ========== getFeature ==========
  describe('getFeature', () => {
    it('returns feature definition for valid id', () => {
      const feature = getFeature('attendance.mark');
      expect(feature).toBeDefined();
      expect(feature!.feature_id).toBe('attendance.mark');
      expect(feature!.category).toBe('attendance');
    });

    it('returns undefined for unknown feature id', () => {
      expect(getFeature('unknown.feature')).toBeUndefined();
    });

    it('returns AI feature with telemetry keys', () => {
      const feature = getFeature('ai.summaries.weekly-digest');
      expect(feature).toBeDefined();
      expect(feature!.telemetry_keys).toContain('ai.summaries.weekly.count');
    });
  });

  // ========== getFeaturesByCategory ==========
  describe('getFeaturesByCategory', () => {
    it('returns all features in attendance category', () => {
      const features = getFeaturesByCategory('attendance');
      expect(features.length).toBeGreaterThan(0);
      features.forEach(f => expect(f.category).toBe('attendance'));
    });

    it('returns all features in finance category', () => {
      const features = getFeaturesByCategory('finance');
      expect(features.length).toBeGreaterThan(0);
      features.forEach(f => expect(f.category).toBe('finance'));
    });

    it('returns group_only features for group_only category', () => {
      const features = getFeaturesByCategory('group_only');
      expect(features.length).toBeGreaterThan(0);
      features.forEach(f => expect(f.group_only).toBe(true));
    });

    it('returns AI OCR features', () => {
      const features = getFeaturesByCategory('ai_ocr');
      expect(features.some(f => f.feature_id === 'ai.ocr.marks')).toBe(true);
    });

    it('returns empty array for unknown category', () => {
      const features = getFeaturesByCategory('unknown' as never);
      expect(features).toEqual([]);
    });
  });

  // ========== isFeatureAllowedForRole ==========
  describe('isFeatureAllowedForRole', () => {
    it('returns true when role is in roles_allowed', () => {
      expect(isFeatureAllowedForRole('core.dashboard', 'teacher')).toBe(true);
    });

    it('returns false when role is not in roles_allowed', () => {
      expect(isFeatureAllowedForRole('attendance.mark', 'student')).toBe(false);
    });

    it('returns false for unknown feature id', () => {
      expect(isFeatureAllowedForRole('unknown.feature', 'admin')).toBe(false);
    });

    it('owner can access core.dashboard', () => {
      expect(isFeatureAllowedForRole('core.dashboard', 'owner')).toBe(true);
    });

    it('parent can access attendance.parent-view', () => {
      expect(isFeatureAllowedForRole('attendance.parent-view', 'parent')).toBe(true);
    });

    it('parent cannot access finance.invoices', () => {
      expect(isFeatureAllowedForRole('finance.invoices', 'parent')).toBe(false);
    });

    it('student can access ai.speech.tts', () => {
      expect(isFeatureAllowedForRole('ai.speech.tts', 'student')).toBe(true);
    });

    it('student cannot access communication.bulk', () => {
      expect(isFeatureAllowedForRole('communication.bulk', 'student')).toBe(false);
    });
  });
});
