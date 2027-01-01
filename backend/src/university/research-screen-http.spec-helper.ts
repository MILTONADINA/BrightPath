/** The university module over the campus double, called as one person. */
import request from 'supertest';
import {
  universityOver,
  type Campus,
} from '../auth/role-grants/testing/authority-source.school-nomination.spec-helper';
import { TENANT } from '../approver-grants/approver-grants.spec-helper';

export interface Call {
  get(path: string): request.Test;
  post(path: string, body: object): request.Test;
}

export async function callOver(
  at: Campus,
  person: string,
  run: (call: Call) => Promise<void>,
  session: { tenant?: string; actorSub?: string } = {},
): Promise<void> {
  const app = await universityOver(
    at,
    person,
    session.tenant ?? TENANT,
    session.actorSub ? { actorSub: session.actorSub } : {},
  );
  const server = app.getHttpServer() as Parameters<typeof request>[0];
  try {
    await run({
      get: (path) => request(server).get(path),
      post: (path, body) => request(server).post(path).send(body),
    });
  } finally {
    await app.close();
  }
}

/** The tertiary family fence (feature 61 FR-003) closes these routes outside tests. */
export function asRunningTests(): void {
  const env = process.env.NODE_ENV;
  beforeAll(() => {
    process.env.NODE_ENV = 'test';
  });
  afterAll(() => {
    process.env.NODE_ENV = env;
  });
}
