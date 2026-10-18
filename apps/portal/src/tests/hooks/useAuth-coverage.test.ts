import { describe, expect, it } from 'vitest';
import { ROLE_HIERARCHY, selectHighestAuthorityRole } from '@brightpath/shared/roles';
import { strongPasswordSchema } from '@/lib/auth/password-schema';
import { OAUTH_PROVIDER_META } from '@/lib/auth/oauthProviders';

describe('authentication boundary rules', () => {
  it('accepts a password satisfying every product rule', () => {
    expect(strongPasswordSchema.safeParse('BrightPath1!').success).toBe(true);
  });

  it('rejects a password shorter than twelve characters', () => {
    expect(strongPasswordSchema.safeParse('Short1!').success).toBe(false);
  });

  it('rejects a password with no uppercase character', () => {
    expect(strongPasswordSchema.safeParse('brightpath1!').success).toBe(false);
  });

  it('rejects a password with no lowercase character', () => {
    expect(strongPasswordSchema.safeParse('BRIGHTPATH1!').success).toBe(false);
  });

  it('rejects a password with no digit', () => {
    expect(strongPasswordSchema.safeParse('BrightPath!!').success).toBe(false);
  });

  it('rejects a password with no special character', () => {
    expect(strongPasswordSchema.safeParse('BrightPath123').success).toBe(false);
  });

  it.each([
    [['teacher', 'principal'], 'principal'],
    [['student', 'parent'], 'parent'],
    [['finance', 'platform_admin'], 'platform_admin'],
    [['teacher'], 'teacher'],
    [['unknown'], ''],
    [[], ''],
    [['student', 'teacher', 'owner'], 'owner'],
    [['vendor', 'platform_admin'], 'vendor'],
  ] as const)('selects the highest-authority presentation role from %j', (roles, want) => {
    expect(selectHighestAuthorityRole(roles)).toBe(want);
  });

  it('keeps platform admin above tenant owners', () => {
    expect(ROLE_HIERARCHY.platform_admin).toBeLessThan(ROLE_HIERARCHY.owner);
  });

  it('keeps principals above teachers', () => {
    expect(ROLE_HIERARCHY.principal).toBeLessThan(ROLE_HIERARCHY.teacher);
  });

  it('keeps parents above students', () => {
    expect(ROLE_HIERARCHY.parent).toBeLessThan(ROLE_HIERARCHY.student);
  });

  it('assigns finance and bursar the same presentation rank', () => {
    expect(ROLE_HIERARCHY.finance).toBe(ROLE_HIERARCHY.bursar);
  });

  it('retains vendor as the highest presentation authority', () => {
    expect(ROLE_HIERARCHY.vendor).toBe(Math.min(...Object.values(ROLE_HIERARCHY)));
  });

  it.each([
    ['google', 'Google'],
    ['azure', 'Microsoft'],
    ['facebook', 'Facebook'],
    ['twitter', 'X (Twitter)'],
  ] as const)('maps the %s provider to its product label', (provider, label) => {
    expect(OAUTH_PROVIDER_META[provider]).toEqual({ id: provider, label });
  });
});
