/**
 * Shared fixture for the feature 81 FR-008 / US-81.4 release security tests:
 * one complete register for one artifact digest and profile.
 */
export const DIGEST = "sha256:1111111111111111111111111111111111111111111111111111111111111111";
export const PROFILE = "FIXTURE_PROFILE_V1";
export const NOW = new Date("2026-11-12T12:00:00Z");

export function completeRegister() {
  return {
    schema: "brightpath.threat-exception-register.v1",
    requiredByProfile: {
      [PROFILE]: {
        controlIds: ["CTRL-RESTORE-GUARD"],
        signalIds: ["restore_duration_seconds"],
        recoveryPathIds: ["RECOVERY-BACKUP-RESTORE"],
        scanners: ["zap-baseline"],
      },
    },
    decisions: [
      { decisionId: "THREAT-001", severity: "CRITICAL", kind: "THREAT", resolution: "EXCEPTED" },
      { decisionId: "PRIV-001", severity: "CRITICAL", kind: "PRIVACY", resolution: "RESOLVED" },
      { decisionId: "THREAT-LOW", severity: "LOW", kind: "THREAT", resolution: "UNRESOLVED" },
    ],
    exceptions: [
      {
        exceptionId: "EXC-001",
        decisionId: "THREAT-001",
        artifactDigest: DIGEST,
        profileId: PROFILE,
        ownerRef: "owner:platform",
        ownerActive: true,
        expiresAt: "2026-12-31T00:00:00Z",
        recoveryProofRef: "rehearsal:2026-11-11",
      },
    ],
    controls: [{ controlId: "CTRL-RESTORE-GUARD", mutationProofRef: "mutation:restore-guard" }],
    signals: [{ signalId: "restore_duration_seconds", available: true }],
    recoveryPaths: [{ pathId: "RECOVERY-BACKUP-RESTORE", ownerRef: "owner:platform", available: true }],
    scans: [{ scanner: "zap-baseline", verdict: "PASSED", artifactDigest: DIGEST }],
  };
}

export function runCases(cases) {
  let failed = 0;
  for (const [name, fn] of cases) {
    try {
      fn();
      console.log(`ok - ${name}`);
    } catch (error) {
      failed += 1;
      console.error(`not ok - ${name}\n  ${error.message}`);
    }
  }
  return failed;
}
