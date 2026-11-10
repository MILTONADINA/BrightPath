/**
 * Feature 79 FR-011 deployment smoke step: capture and evaluate the headers of
 * the exact deployed responses (success, 4xx, 5xx, static asset, service
 * worker) and print a JSON report bound to the deployed artifact id.
 *
 * Usage (no secrets; only public URLs):
 *   npx ts-node scripts/capture-response-policy-evidence.ts plan.json
 * plan.json: { "artifactId", "environment", "surface", "firstPartyOrigins",
 *              "targets": [{ "kind", "url", "sensitive" }] }
 * Exit code 0 only when every required kind was captured and passed.
 */
import * as fs from 'fs';
import { firstSchoolHeaderPolicy } from '../src/common/graph-security-content-headers-policy-helper';
import {
  CaptureTarget,
  captureResponsePolicy,
} from '../src/common/security-content/response-policy-capture.helper';

interface PlanFile {
  artifactId: string;
  environment: string;
  surface: 'portal' | 'marketing' | 'api';
  firstPartyOrigins: string[];
  targets: CaptureTarget[];
}

async function main(): Promise<void> {
  const file = process.argv[2];
  if (!file) throw new Error('usage: capture-response-policy-evidence.ts plan.json');
  const plan = JSON.parse(fs.readFileSync(file, 'utf8')) as PlanFile;
  const report = await captureResponsePolicy(
    {
      artifactId: plan.artifactId,
      environment: plan.environment,
      policy: firstSchoolHeaderPolicy(plan.surface, plan.environment, plan.firstPartyOrigins),
      targets: plan.targets,
    },
    async (url) => {
      const res = await fetch(url, { redirect: 'manual', cache: 'no-store' });
      const headers: Record<string, string> = {};
      res.headers.forEach((value, key) => {
        headers[key] = value;
      });
      return { status: res.status, headers };
    },
    new Date(),
  );
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  process.exitCode = report.outcome === 'pass' ? 0 : 1;
}

main().catch((err: Error) => {
  process.stderr.write(`capture failed: ${err.message}\n`);
  process.exitCode = 2;
});
