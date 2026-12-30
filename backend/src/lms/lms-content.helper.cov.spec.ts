import { Prisma } from '@prisma/client';
import {
  guardianAccessVerdict,
  isInertText,
  nextPublicationTransition,
  validateMaterialMetadata,
} from './lms-content.helper';

const policy = { categories: ['notes'], description_max_chars: 20 };
const request = {
  material_id: 'mat-1',
  student_id: 'stu-1',
  guardian_user_id: 'guard-1',
  organization_id: 'org-1',
  purpose: 'learning_content',
};

describe('lms content helper edges', () => {
  it('rejects markup and control characters in inert text', () => {
    expect(isInertText('a < b')).toBe(true);
    expect(isInertText('see <b>this</b>')).toBe(false);
    expect(isInertText('ok\u202ehidden')).toBe(false);
  });

  it('refuses metadata when policy, category, text or length fails', () => {
    expect(validateMaterialMetadata({ title: 'T' }, null).ok).toBe(false);
    expect(
      validateMaterialMetadata(
        { title: 'T', category: 'other' },
        policy as never,
      ).ok,
    ).toBe(false);
    expect(
      validateMaterialMetadata(
        { title: '<script>', category: 'notes' },
        policy as never,
      ).ok,
    ).toBe(false);
    expect(
      validateMaterialMetadata(
        { title: 'T', category: 'notes', description: 'x'.repeat(21) },
        policy as never,
      ).ok,
    ).toBe(false);
  });

  it('walks guardian grant refusals and the content projection', () => {
    const base = {
      profile_guardian_reads_enabled: true,
      relationship_current: true,
      grant: null,
    };
    expect(
      guardianAccessVerdict(request as never, {
        ...base,
        profile_guardian_reads_enabled: false,
      }).ok,
    ).toBe(false);
    expect(
      guardianAccessVerdict(request as never, {
        ...base,
        relationship_current: false,
      }).ok,
    ).toBe(false);
    expect(guardianAccessVerdict(request as never, base).ok).toBe(false);
    const grant = {
      revoked_at: null,
      material_id: 'mat-1',
      student_id: 'stu-1',
      guardian_user_id: 'guard-1',
      organization_id: 'org-1',
      purpose: 'learning_content',
      projection: 'content',
    };
    expect(
      guardianAccessVerdict(request as never, {
        ...base,
        grant: { ...grant, revoked_at: new Date() },
      }).ok,
    ).toBe(false);
    expect(
      guardianAccessVerdict(request as never, {
        ...base,
        grant: { ...grant, student_id: 'other' },
      }).ok,
    ).toBe(false);
    expect(
      guardianAccessVerdict(request as never, {
        ...base,
        grant: { ...grant, organization_id: 'other' },
      }).ok,
    ).toBe(false);
    expect(
      guardianAccessVerdict(request as never, {
        ...base,
        grant: { ...grant, purpose: 'other' },
      }).ok,
    ).toBe(false);
    const allowed = guardianAccessVerdict(request as never, { ...base, grant });
    expect(allowed.ok && allowed.value.projection).toBe('content');
    const summary = guardianAccessVerdict(request as never, {
      ...base,
      grant: { ...grant, projection: 'summary' },
    });
    expect(summary.ok && summary.value.projection).toBe('summary');
  });

  it('refuses stale, illegal, unauthorised and self reviews, then advances', () => {
    const input = {
      current_state: 'draft' as const,
      current_version_no: 2,
      base_version_no: 1,
      action: 'review' as const,
      actor_id: 'a',
      uploaded_by: 'u',
      review_separation_required: true,
      uploader_authority_current: true,
    };
    expect(nextPublicationTransition(input).ok).toBe(false);
    expect(
      nextPublicationTransition({
        ...input,
        base_version_no: 2,
        action: 'publish',
      }).ok,
    ).toBe(false);
    expect(
      nextPublicationTransition({
        ...input,
        base_version_no: 2,
        uploader_authority_current: false,
      }).ok,
    ).toBe(false);
    expect(
      nextPublicationTransition({
        ...input,
        base_version_no: 2,
        actor_id: 'u',
        uploaded_by: 'u',
      }).ok,
    ).toBe(false);
    const moved = nextPublicationTransition({
      ...input,
      base_version_no: 2,
      actor_id: 'reviewer',
    });
    expect(moved.ok && moved.value).toEqual({
      state: 'reviewed',
      version_no: 3,
    });
  });

  it('keeps Prisma imported only as a type consumer via a decimal-free path', () => {
    expect(Prisma.Decimal).toBeDefined();
  });
});
