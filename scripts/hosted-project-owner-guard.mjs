#!/usr/bin/env node
// INV-SEC-270: non-loopback operational targets require an explicit owner step.
import { pathToFileURL } from 'node:url';

export function assertOwnerHostedTarget(target, env = process.env) {
  let local = false;
  try {
    const url = new URL(target);
    local = ['http:', 'https:'].includes(url.protocol)
      && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
      && !url.username && !url.password;
  } catch {
    // Unknown targets are not evidence of a local-only operation.
  }
  if (!local && env.BP_ALLOW_HOSTED_PROJECT !== 'owner') {
    const error = new Error('REFUSED: this step reaches a hosted project and is an owner-run step; requires BP_ALLOW_HOSTED_PROJECT=owner.');
    error.exitCode = 2;
    throw error;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    for (const target of process.argv.slice(2).length ? process.argv.slice(2) : ['']) {
      assertOwnerHostedTarget(target);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
