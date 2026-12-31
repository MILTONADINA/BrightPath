/**
 * Feature 79 FR-011 deployment smoke step: capture and evaluate the headers of
 * the exact deployed responses (success, 4xx, 5xx, static asset, service
 * worker) and print a JSON report bound to the deployed artifact id.
 *
 * Usage (no secrets; only public URLs):
 *   npx ts-node scripts/capture-response-policy-evidence.ts plan.json [--record]
 * plan.json: { "artifactId", "environment", "surface", "firstPartyOrigins",
 *              "targets": [{ "kind", "url", "sensitive" }] }
 * Exit code 0 only when every required kind was captured and passed.
 * --record also appends each response to response_policy_evidence (needs the
 * database connection of the target environment); exit 0 then also needs every
 * recorded row for the artifact to pass.
 */
import * as fs from 'fs';
import { firstSchoolHeaderPolicy } from '../src/common/graph-security-content-headers-policy-helper';
import {
  CaptureTarget,
  captureResponsePolicy,
  Fetcher,
} from '../src/common/security-content/response-policy-capture.helper';
import { ResponsePolicyEvidenceService } from '../src/common/security-content/response-policy-evidence.service';
import { recordResponsePolicyCapture } from '../src/common/security-content/response-policy-record.helper';
import { PrismaService } from '../src/prisma/prisma.service';

interface PlanFile {
  artifactId: string;
  environment: string;
  surface: 'portal' | 'marketing' | 'api';
  firstPartyOrigins: string[];
  targets: CaptureTarget[];
}

const fetchServed: Fetcher = async (url) => {
  const res = await fetch(url, { redirect: 'manual', cache: 'no-store' });
  const headers: Record<string, string> = {};
  res.headers.forEach((value, key) => {
    headers[key] = value;
  });
  return { status: res.status, headers };
};

async function main(): Promise<void> {
  const [file, flag] = process.argv.slice(2);
  if (!file || (flag !== undefined && flag !== '--record'))
    throw new Error(
      'usage: capture-response-policy-evidence.ts plan.json [--record]',
    );
  const input = JSON.parse(fs.readFileSync(file, 'utf8')) as PlanFile;
  const plan = {
    artifactId: input.artifactId,
    environment: input.environment,
    policy: firstSchoolHeaderPolicy(
      input.surface,
      input.environment,
      input.firstPartyOrigins,
    ),
    targets: input.targets,
  };
  if (flag === undefined) {
    const report = await captureResponsePolicy(plan, fetchServed, new Date());
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    process.exitCode = report.outcome === 'pass' ? 0 : 1;
    return;
  }
  const prisma = new PrismaService();
  try {
    const recorded = await recordResponsePolicyCapture(
      plan,
      fetchServed,
      new ResponsePolicyEvidenceService(prisma),
      new Date(),
    );
    process.stdout.write(`${JSON.stringify(recorded, null, 2)}\n`);
    process.exitCode =
      recorded.report.outcome === 'pass' && recorded.artifactPasses ? 0 : 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: Error) => {
  process.stderr.write(`capture failed: ${err.message}\n`);
  process.exitCode = 2;
});
