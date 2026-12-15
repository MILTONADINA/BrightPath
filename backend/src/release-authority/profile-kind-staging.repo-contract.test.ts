import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generatePractice } from './testing/practice-generated-root.fixtures';
import { startReleaseAuthorityDb } from './testing/release-authority-pglite.fixtures';
import { createProductionBootProbe } from './production-boot-probe.helper';
import { installProductionBoot } from './production-boot-policy.loader';
import { ReleaseAuthorityBootInstallationStore } from './release-authority-boot-installation.service';
import { bootControlContext } from './release-authority-control-context.helper';
import { ReleaseAuthorityAdmissionStore } from './release-authority-admission.service';
import { ReleaseAuthorityControlStore } from './release-authority-control-store.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  manifestDigest,
  storedProfileStillTrusted,
} from './manifest-admission.helper';
import {
  canonicalJson,
  sha256Digest,
} from './release-authority-canonical.helper';
import { signEnvelope } from './testing/release-authority.fixtures';
import type { ProfileManifestBody } from './release-authority.types';

it.each([
  'other-school-only',
  'exact',
  'extra-school',
  'extra-tenant',
] as const)(
  'INV-SEC-265 staging requires exact committed membership: %s',
  async (scenario) => {
    const p = generatePractice(
      'practice-kind-schools',
      'practice-local',
      true,
      true,
    );
    const db = await startReleaseAuthorityDb();
    try {
      const probe = await createProductionBootProbe(p.env, db.prisma, {
        artifactRoot: p.artifact_root,
      });
      const installed = await installProductionBoot(
        p.env,
        probe,
        new ReleaseAuthorityBootInstallationStore(db.prisma),
      );
      expect(installed.findings).toEqual([]);
      const context = bootControlContext(installed.source, p.env, new Date());
      if (!context) throw new Error('installed kind context missing');
      const admissions = new ReleaseAuthorityAdmissionStore(db.prisma);
      const store = new ReleaseAuthorityStore(db.prisma);
      const publicationBytes = readFileSync(
        join(p.dir, 'publication-profile.signed.json'),
        'utf8',
      );
      const publication: ProfileManifestBody =
        JSON.parse(publicationBytes).body;
      expect(
        await admissions.admitProfile(publicationBytes, context, {
          intent_id: 'kind-publication',
          request_id: 'kind-request',
          actor_ref: 'practice-owner',
        }),
      ).toMatchObject({ outcome: 'ADMITTED' });
      for (const [body, from, to, version, receiptName] of [
        [
          publication,
          'DISABLED',
          'STAGED',
          1,
          'publication-widen-stage.signed.json',
        ],
        [p.baseline_body, 'ENABLED', 'REVOKED', 1, null],
        [
          publication,
          'STAGED',
          'ENABLED',
          2,
          'publication-widen-enable.signed.json',
        ],
      ] as const) {
        const receipt = receiptName
          ? readFileSync(join(p.dir, receiptName), 'utf8')
          : undefined;
        expect(
          await store.transition(
            {
              target_key: p.target_key,
              manifest_digest: manifestDigest(body),
              from,
              to,
              expected_row_version: version,
              intent_id: receipt
                ? JSON.parse(receipt).body.intent_id
                : 'kind-revoke',
              request_id: 'kind-request',
              actor_ref: 'practice-owner',
              owner_receipt: receipt,
            },
            context.policy,
            context.profile_contract,
          ),
        ).toMatchObject({ outcome: 'COMMITTED', state: to });
      }
      const tenant = '20000000-0000-4000-8000-00000000000a';
      const schoolA = '20000000-0000-4000-8000-0000000000b1';
      const schoolB = '20000000-0000-4000-8000-0000000000b2';
      const otherTenant = '20000000-0000-4000-8000-00000000000b';
      const filesA = p.school(tenant, schoolA);
      const filesB = p.school(tenant, schoolB);
      for (const [index, files] of [filesA, filesB].entries()) {
        expect(
          await admissions.admitProfile(
            files['school-profile.signed.json'],
            context,
            {
              intent_id: `kind-admit-${index}`,
              request_id: 'kind-request',
              actor_ref: 'practice-owner',
            },
          ),
        ).toMatchObject({ outcome: 'ADMITTED' });
      }
      const liveBaseline =
        await db.prisma.release_authority_manifests.findUniqueOrThrow({
          where: { manifest_digest: manifestDigest(publication) },
        });
      expect(liveBaseline.policy_digest).toBe(p.policy_digest);
      expect(
        storedProfileStillTrusted(
          liveBaseline.manifest_bytes,
          liveBaseline.manifest_digest,
          context.policy,
        ),
      ).toEqual(publication);
      expect(
        await db.prisma.release_authority_activations.findUnique({
          where: { manifest_digest: liveBaseline.manifest_digest },
        }),
      ).toMatchObject({ state: 'ENABLED' });
      expect(await db.prisma.release_authority_boot_installations.count()).toBe(
        1,
      );
      await db.prisma
        .$executeRaw`INSERT INTO public.tenants (id) VALUES (${tenant}::uuid)`;
      await db.prisma
        .$executeRaw`INSERT INTO public.organizations (id) VALUES (${schoolB}::uuid)`;
      await db.prisma
        .$executeRaw`INSERT INTO public.organizations (id) VALUES (${schoolA}::uuid)`;
      await db.prisma
        .$executeRaw`INSERT INTO public.tenants (id) VALUES (${otherTenant}::uuid)`;
      const memberA = { tenant_id: tenant, school_id: schoolA };
      const memberB = { tenant_id: tenant, school_id: schoolB };
      const membershipB = canonicalJson(
        scenario === 'other-school-only'
          ? [memberB]
          : scenario === 'exact'
            ? [memberA]
            : [
                memberA,
                scenario === 'extra-school'
                  ? memberB
                  : { tenant_id: otherTenant, school_id: schoolB },
              ],
      );
      const change = JSON.parse(
        filesA['school-cohort-change.signed.json'],
      ).body;
      const signedForB = signEnvelope(
        { ...change, membership_digest: sha256Digest(membershipB) },
        [p.root],
      );
      expect(
        await new ReleaseAuthorityControlStore(db.prisma).changeCohort(
          signedForB,
          membershipB,
          context,
          'practice-owner',
        ),
      ).toMatchObject({ outcome: 'COMMITTED' });
      const receipt = filesA['school-widen.signed.json'];
      const body: ProfileManifestBody = JSON.parse(
        filesA['school-profile.signed.json'],
      ).body;
      const audits = await db.prisma.release_authority_audit.count();
      const result = await store.transition(
        {
          target_key: p.target_key,
          manifest_digest: manifestDigest(body),
          from: 'DISABLED',
          to: 'STAGED',
          expected_row_version: 1,
          intent_id: JSON.parse(receipt).body.intent_id,
          request_id: 'kind-request',
          actor_ref: 'practice-owner',
          owner_receipt: receipt,
        },
        context.policy,
        context.profile_contract,
      );
      if (scenario === 'exact') {
        expect(result).toMatchObject({ outcome: 'COMMITTED', state: 'STAGED' });
        expect(await db.prisma.release_authority_audit.count()).toBe(
          audits + 1,
        );
        expect(
          await db.prisma.release_authority_activations.findUnique({
            where: { manifest_digest: manifestDigest(body) },
          }),
        ).toMatchObject({ state: 'STAGED', row_version: 2 });
        return;
      }
      expect(result).toEqual({
        outcome: 'REFUSED',
        code: 'TAGGED_SCOPE_MISMATCH',
      });
      expect(await db.prisma.release_authority_audit.count()).toBe(audits);
      expect(
        await db.prisma.release_authority_activations.findUnique({
          where: { manifest_digest: manifestDigest(body) },
        }),
      ).toMatchObject({ state: 'DISABLED', row_version: 1 });
      console.log(
        'INV-SEC-265_KIND school_admissions=2 baseline=trusted boot_installations=1 mismatched_membership=refused',
      );
    } finally {
      await db.stop();
    }
  },
  120_000,
);
