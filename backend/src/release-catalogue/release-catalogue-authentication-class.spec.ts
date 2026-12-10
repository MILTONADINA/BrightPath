/**
 * ADR-007 §3 ("profile-scope kind, authentication class" are separate
 * catalogue facts) and §7 pre-principal amendment: "This ADR admits exactly
 * three operations as `PRE_PRINCIPAL`: `auth.bff.web_session_login`
 * (sign-in), `auth.bff.web_session_refresh` (refresh) and
 * `auth.bff.web_session_logout` (revoke). No other operation is
 * `PRE_PRINCIPAL` until an amendment of this ADR names its id".
 */
import {
  validateCatalogue,
  validateCatalogueEntry,
  type CatalogueEntry,
} from '../common/release-operation-catalogue.helper';
import {
  AUTHENTICATION_CLASSES,
  PRE_PRINCIPAL_OPERATION_IDS,
  authenticationClassFindings,
} from '../common/release-operation-authentication-class.helper';
import { verifyReleaseBuild } from './adr007-release-build.helper';
import { evaluateCatalogueTotality } from './release-catalogue-startup.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

const SIGN_IN = 'auth.bff.web_session_login';
const REFRESH = 'auth.bff.web_session_refresh';
const LOGOUT = 'auth.bff.web_session_logout';
const STATUS = 'auth.bff.web_session_status';

function byId(id: string): CatalogueEntry {
  const entry = RELEASE_CATALOGUE_ENTRIES.find(
    (e) => e.catalogue_operation_id === id,
  );
  if (!entry) throw new Error(`no catalogue entry ${id}`);
  return entry;
}

function compiledOf(entries: readonly CatalogueEntry[]) {
  return entries.map(({ binding, artifact_member }) => ({
    binding,
    artifact_member,
  }));
}

describe('ADR-007 pre-principal census: authentication class by id', () => {
  it('the mandatory signed three are unchanged; Amendment 3 adds only optional setup', () => {
    const carriers = [
      ...new Set(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (e) => e.authentication_class === 'PRE_PRINCIPAL',
        ).map((e) => e.catalogue_operation_id),
      ),
    ].sort();
    expect(carriers).toEqual([SIGN_IN, LOGOUT, REFRESH, 'auth.bff.setup_complete'].sort());
    expect([...PRE_PRINCIPAL_OPERATION_IDS].sort()).toEqual(carriers.filter((id) => id !== 'auth.bff.setup_complete'));
  });

  it('fails when a fourth operation declares PRE_PRINCIPAL', () => {
    const fourth: CatalogueEntry = {
      ...byId(STATUS),
      scope_kind: 'PUBLICATION',
      authentication_class: 'PRE_PRINCIPAL',
    };
    expect(validateCatalogueEntry(fourth)).toEqual([
      {
        defect: 'AUTHENTICATION_CLASS_INVALID',
        subject: STATUS,
        detail: 'PRE_PRINCIPAL:not-admitted-by-id',
      },
    ]);
  });

  it('a catalogue scope_kind of PRE_PRINCIPAL never makes an operation PRE_PRINCIPAL', () => {
    const legacyScope = RELEASE_CATALOGUE_ENTRIES.filter(
      (e) => e.scope_kind === 'PRE_PRINCIPAL',
    );
    // Only the entries to which the ADR assigns no profile-scope kind keep it.
    expect(legacyScope.map((e) => e.catalogue_operation_id).sort()).toEqual([
      'auth.oauth.provider_callback',
      'public.lead.contact_submit',
    ]);
    for (const entry of legacyScope)
      expect(entry.authentication_class).not.toBe('PRE_PRINCIPAL');
  });

  it('the three sit inside PUBLICATION scope and no listed id may declare another class', () => {
    for (const id of [SIGN_IN, REFRESH, LOGOUT]) {
      expect(byId(id).scope_kind).toBe('PUBLICATION');
      expect(validateCatalogueEntry(byId(id))).toEqual([]);
      expect(
        validateCatalogueEntry({ ...byId(id), authentication_class: 'USER' }),
      ).toEqual([
        {
          defect: 'AUTHENTICATION_CLASS_INVALID',
          subject: id,
          detail: 'listed-id:USER',
        },
      ]);
    }
    expect(
      validateCatalogueEntry({ ...byId(SIGN_IN), scope_kind: 'TENANT' }),
    ).toEqual([
      {
        defect: 'AUTHENTICATION_CLASS_INVALID',
        subject: SIGN_IN,
        detail: 'PRE_PRINCIPAL:scope:TENANT',
      },
    ]);
  });

  it('refuses an authentication class outside the ADR vocabulary', () => {
    const forged = { ...byId(STATUS) };
    Reflect.set(forged, 'authentication_class', 'PRE_AUTHENTICATED');
    expect(validateCatalogueEntry(forged)).toEqual([
      {
        defect: 'AUTHENTICATION_CLASS_INVALID',
        subject: STATUS,
        detail: 'PRE_AUTHENTICATED',
      },
    ]);
  });
});

describe('ADR-007 §3 scope split: profile-scope kind is its own fact', () => {
  it('every release entry declares a known authentication class', () => {
    expect(authenticationClassFindings(RELEASE_CATALOGUE_ENTRIES)).toEqual([]);
    for (const entry of RELEASE_CATALOGUE_ENTRIES)
      expect(AUTHENTICATION_CLASSES).toContain(entry.authentication_class);
  });

  it('the session status read takes the stage-two scope kind TENANT, not PRE_PRINCIPAL', () => {
    expect(byId(STATUS).scope_kind).toBe('TENANT');
    expect(byId(STATUS).authentication_class).toBe('USER');
  });

  it('health, readiness and version check no longer carry PRE_PRINCIPAL as their scope kind', () => {
    expect(byId('meta.health.liveness').scope_kind).toBe('CONTROL_PLANE');
    expect(byId('meta.health.readiness').scope_kind).toBe('CONTROL_PLANE');
    expect(byId('meta.version_policy.check').scope_kind).toBe('PUBLICATION');
  });

  it('startup totality refuses a release entry with no authentication class', () => {
    const missing = { ...byId(STATUS) };
    Reflect.deleteProperty(missing, 'authentication_class');
    const entries = RELEASE_CATALOGUE_ENTRIES.map((e) =>
      e.catalogue_operation_id === STATUS ? missing : e,
    );
    const report = evaluateCatalogueTotality(entries, compiledOf(entries), [
      'backend',
    ]);
    expect(report.ok).toBe(false);
    expect(report.findings).toContainEqual({
      defect: 'AUTHENTICATION_CLASS_MISSING',
      subject: STATUS,
    });
  });

  it('the release build refuses a release entry with no authentication class', () => {
    const missing = { ...byId(SIGN_IN) };
    Reflect.deleteProperty(missing, 'authentication_class');
    const surface = [`backend:${missing.binding}`];
    const findings = verifyReleaseBuild(
      {
        entries: [missing],
        allowlist: [SIGN_IN],
        artifactMembers: ['backend'],
      },
      {
        compiled: compiledOf([missing]),
        router: surface,
        discovery: surface,
        published: surface,
      },
    );
    expect(findings).toContain(`AUTHENTICATION_CLASS_MISSING:${SIGN_IN}:`);
  });

  it('two aliases that differ only in authentication class are not one operation', () => {
    const a = byId('meta.version_policy.check');
    const b: CatalogueEntry = {
      ...a,
      binding: 'GET /api/v1/app/version-check-alias',
      authentication_class: 'USER',
    };
    expect(
      validateCatalogue([a, b], compiledOf([a, b]), ['backend']).findings,
    ).toContainEqual({
      defect: 'ALIAS_SEMANTICS_DIFFER',
      subject: a.catalogue_operation_id,
    });
  });
});
