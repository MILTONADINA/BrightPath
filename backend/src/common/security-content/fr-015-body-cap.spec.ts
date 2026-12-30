import express from 'express';
import { AddressInfo } from 'net';
import { Server } from 'http';
import {
  DEFAULT_JSON_BODY_CAP_BYTES,
  RouteBodyCap,
  TRANSPORT_BODY_CEILING_BYTES,
  createBodyCapMiddleware,
  resolveBodyCap,
} from './body-cap.middleware';

const OVERRIDES: RouteBodyCap[] = [
  {
    method: 'POST',
    path: /^\/api\/v1\/imports$/,
    capBytes: 4 * 1024 * 1024,
    justification: 'bulk import, reviewed',
  },
  {
    method: 'POST',
    path: /^\/api\/v1\/unjustified$/,
    capBytes: 4 * 1024 * 1024,
    justification: '  ',
  },
  {
    method: 'PUT',
    path: /^\/api\/v1\/huge$/,
    capBytes: 50 * 1024 * 1024,
    justification: 'clamped to the ceiling',
  },
];

describe('FR-015 per-route body cap (413 before domain logic)', () => {
  it('resolves the 1 MB default, justified overrides and the transport ceiling', () => {
    expect(resolveBodyCap('POST', '/api/v1/students', OVERRIDES)).toBe(
      DEFAULT_JSON_BODY_CAP_BYTES,
    );
    expect(resolveBodyCap('post', '/api/v1/imports', OVERRIDES)).toBe(
      4 * 1024 * 1024,
    );
    expect(resolveBodyCap('POST', '/api/v1/unjustified', OVERRIDES)).toBe(
      DEFAULT_JSON_BODY_CAP_BYTES,
    );
    expect(resolveBodyCap('PUT', '/api/v1/huge', OVERRIDES)).toBe(
      TRANSPORT_BODY_CEILING_BYTES,
    );
    expect(resolveBodyCap('POST', '/api/v1/students')).toBe(
      DEFAULT_JSON_BODY_CAP_BYTES,
    );
  });

  describe('through a real express app', () => {
    let server: Server;
    let base: string;
    const reached = jest.fn();

    beforeAll(async () => {
      const app = express();
      app.use(createBodyCapMiddleware(OVERRIDES));
      app.use(express.json({ limit: '10mb' }));
      app.post(/.*/, (req, res) => {
        reached(req.body);
        res.json({ ok: true, keys: Object.keys(req.body ?? {}) });
      });
      app.use(
        (
          err: Error,
          _req: express.Request,
          res: express.Response,
          _next: express.NextFunction,
        ) => {
          res.status(400).json({ error: err.message });
        },
      );
      await new Promise<void>((resolve) => {
        server = app.listen(0, () => resolve());
      });
      base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });
    afterAll(
      () => new Promise<void>((resolve) => server.close(() => resolve())),
    );
    beforeEach(() => reached.mockClear());

    const post = (
      path: string,
      body: string,
      type = 'application/json',
      headers: Record<string, string> = {},
    ) =>
      fetch(`${base}${path}`, {
        method: 'POST',
        body,
        headers: { 'content-type': type, ...headers },
      });

    it('admits a body under the cap', async () => {
      const res = await post('/api/v1/students', JSON.stringify({ a: 1 }));
      expect(res.status).toBe(200);
      expect(reached).toHaveBeenCalledWith({ a: 1 });
    });

    it('answers 413 with the typed envelope and never reaches the handler', async () => {
      const big = JSON.stringify({
        s: 'x'.repeat(DEFAULT_JSON_BODY_CAP_BYTES),
      });
      const res = await post('/api/v1/students', big);
      expect(res.status).toBe(413);
      const body = (await res.json()) as { error: { code: string } };
      expect(body.error.code).toBe('SECURITY.PAYLOAD.TOO_LARGE');
      expect(JSON.stringify(body)).not.toContain('xxxx');
      expect(reached).not.toHaveBeenCalled();
    });

    it('applies a justified larger cap per route', async () => {
      const big = JSON.stringify({
        s: 'x'.repeat(DEFAULT_JSON_BODY_CAP_BYTES + 10),
      });
      expect((await post('/api/v1/imports', big)).status).toBe(200);
    });

    it('caps urlencoded bodies too and passes other content types through', async () => {
      const form = `s=${'x'.repeat(DEFAULT_JSON_BODY_CAP_BYTES + 10)}`;
      expect(
        (
          await post(
            '/api/v1/students',
            form,
            'application/x-www-form-urlencoded',
          )
        ).status,
      ).toBe(413);
      expect(
        (
          await post(
            '/api/v1/students',
            'a=1',
            'application/x-www-form-urlencoded',
          )
        ).status,
      ).toBe(200);
      expect(
        (await post('/api/v1/students', 'plain', 'text/plain')).status,
      ).toBe(200);
    });

    it('forwards a malformed JSON error to the next error handler', async () => {
      const res = await post('/api/v1/students', '{bad');
      expect(res.status).toBe(400);
      expect(reached).not.toHaveBeenCalled();
    });
  });
});
