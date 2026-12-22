/**
 * P1-56 / Feature 41 FR-010: in a release build a teacher navigation entry is
 * offered only when every operation its screen calls is catalogued and enabled
 * for the release profile. Presentation only: it can remove an entry, never add
 * one, and it authorizes nothing. The backend authorizes every call.
 *
 * The enabled requirements are those of the release screen list, so there is no
 * second hand-kept profile here. Non-release builds are not restricted, as for
 * portalRouteInBuild.
 */
import { PORTAL_ENABLED_SCREENS } from '@/release/enabled-screens';
import { currentBuildMode, isNonReleaseBuildMode } from '@/routes/release-profile-routes';
import { SHARED_DECLARATIONS } from './teacherDeclarations.shared';
import { RECORDS_DECLARATIONS } from './teacherDeclarations.records';
import { SETTINGS_DECLARATIONS } from './teacherDeclarations.settings';
import { TEACHING_DECLARATIONS } from './teacherDeclarations.teaching';
import type { EntryDeclarations } from './teacherEntries.types';

export const TEACHER_NAV_DECLARATIONS: EntryDeclarations = Object.freeze({
  ...TEACHING_DECLARATIONS,
  ...SHARED_DECLARATIONS,
  ...RECORDS_DECLARATIONS,
  ...SETTINGS_DECLARATIONS,
});

const profileRequirements = (): ReadonlySet<string> =>
  new Set(PORTAL_ENABLED_SCREENS.flatMap((screen) => [...screen.requirements]));

/** Entries only teaching work offers; they must always carry a declaration. */
const teachingEntry = (href: string) => href.startsWith('/teacher/') || href === '/grades/class-entry';

/**
 * Which navigation list is being drawn, not who may do anything. A teacher's
 * list is gated in full. A grant-only principal (no role rows, how a
 * first-school teacher signs in) is gated on the teaching entries. Other lists
 * are left alone.
 */
export type NavigationAudience = 'teacher' | 'grant-only' | 'other';

export function navigationAudience(roles: readonly { role: string }[] | undefined): NavigationAudience {
  if (!roles?.length) return 'grant-only';
  return roles.some(({ role }) => role === 'teacher') ? 'teacher' : 'other';
}

export interface DeclaredEntryOptions {
  mode?: string;
  audience?: NavigationAudience;
  declarations?: EntryDeclarations;
  enabled?: ReadonlySet<string>;
}

export function declaredEntryInRelease(href: string, options: DeclaredEntryOptions = {}): boolean {
  if (isNonReleaseBuildMode(options.mode ?? currentBuildMode())) return true;
  const audience = options.audience ?? 'other';
  const teaching = teachingEntry(href);
  if (audience === 'other' || (audience === 'grant-only' && !teaching)) return true;
  const declarations = options.declarations ?? TEACHER_NAV_DECLARATIONS;
  // A shared screen nobody declared is not a teacher entry.
  if (!Object.prototype.hasOwnProperty.call(declarations, href)) return !teaching;
  const enabled = options.enabled ?? profileRequirements();
  return Object.values(declarations[href].operations)
    .every((requirement) => requirement !== null && enabled.has(requirement));
}
