import { Test } from '@nestjs/testing';
import { EmailModule } from '../email.module';
import { EmailService } from '../email.service';
import { assertResendTransportAdmitted } from '../email-resend-transport.helper';
import { EMAIL_SEND_MAX_ATTEMPTS } from '../email-retry.util';
import { SystemEmailSinkProvider } from './system-email-provider.adapter';
import { SystemEmailBoundaryService } from './system-email-boundary.service';
import {
  SystemEmailReleaseAdmission,
  SYSTEM_EMAIL_CANDIDATE_BINDINGS,
} from './system-email-release-admission.helper';
import { wireSystemEmailBoundary } from './system-email-wiring.helper';
import { boundaryFixture } from './system-email-boundary.spec-helper';
import {
  practiceMailAdmission,
  productionMailEnv,
} from './production-mail.spec-helper';

function wiring(
  f: ReturnType<typeof boundaryFixture>,
  admission: SystemEmailReleaseAdmission,
) {
  const env = productionMailEnv();
  const recordOutcome = jest.fn(async () => undefined);
  const { boundary } = wireSystemEmailBoundary({
    env: () => env,
    registry: f.registry,
    admission,
    store: {
      reserve: f.reserve,
      casToIndeterminate: f.cas,
      recordProviderReference: f.reference,
      recordOutcome,
      auditDenied: f.auditDenied,
    },
  });
  return { boundary, recordOutcome };
}

/** CTO-MAIL-ADMISSION-001 / INV-SEC-145: production mode, real gate and HTTP adapter. */
describe('production system mail behind test-only signed admission', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
    jest.restoreAllMocks();
  });

  it('refuses every candidate mail before resolving a source when nothing is admitted', async () => {
    const practice = await practiceMailAdmission([]);
    const fetch = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('must not reach provider'));
    try {
      for (const purpose of [
        'ACCOUNT_SETUP_LINK',
        'PASSWORD_RECOVERY_LINK',
        'ONBOARDING_VERIFICATION_CODE',
      ] as const) {
        const f = boundaryFixture(purpose);
        const { boundary } = wiring(f, practice.admission);
        await expect(boundary.send(f.context)).rejects.toMatchObject({
          code: 'RELEASE.OPERATION.DISABLED',
        });
        expect(f.resolve).not.toHaveBeenCalled();
        expect(f.reserve).not.toHaveBeenCalled();
      }
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      await practice.close();
    }
  });

  it.each([
    'ACCOUNT_SETUP_LINK',
    'PASSWORD_RECOVERY_LINK',
    'ONBOARDING_VERIFICATION_CODE',
  ] as const)(
    '%s: signed practice admission reaches Resend once, exact retries never send twice',
    async (purpose) => {
      const practice = await practiceMailAdmission();
      const fetch = jest.spyOn(globalThis, 'fetch');
      fetch.mockResolvedValue(
        new Response(JSON.stringify({ id: 'sandbox-reference' }), {
          status: 200,
        }),
      );
      try {
        const f = boundaryFixture(purpose);
        const { boundary } = wiring(f, practice.admission);
        await expect(boundary.send(f.context)).resolves.toMatchObject({
          success: true,
          effectState: 'INDETERMINATE',
        });
        await expect(boundary.send(f.context)).resolves.toMatchObject({
          success: false,
          effectState: 'INDETERMINATE',
        });
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(fetch.mock.calls[0][1]).toMatchObject({
          headers: {
            'Idempotency-Key': `brightpath-email-effect-${f.current()?.id}`,
          },
        });
        expect(f.events.indexOf('cas')).toBeLessThan(
          f.events.indexOf('reference'),
        );
        expect(f.cas).toHaveBeenCalledTimes(1);
        expect(f.reference).toHaveBeenCalledWith(
          f.current()?.id,
          'sandbox-reference',
        );
      } finally {
        await practice.close();
      }
    },
  );

  it('a valid signature for the wrong operation never admits the transport', async () => {
    const practice = await practiceMailAdmission(
      SYSTEM_EMAIL_CANDIDATE_BINDINGS.slice(1).map((b) => b.id),
    );
    try {
      expect(await practice.admission.transportAdmitted()).toBe(false);
      expect(() => assertResendTransportAdmitted(productionMailEnv())).toThrow(
        'forbidden',
      );
    } finally {
      await practice.close();
    }
  });

  it('a tampered signature cannot admit production even when the mutable row says enabled', async () => {
    const practice = await practiceMailAdmission();
    try {
      practice.corruptSignature();
      expect(await practice.admission.transportAdmitted()).toBe(false);
    } finally {
      await practice.close();
    }
  });

  it('revocation after reservation refuses initiation and does not consume the CAS', async () => {
    const practice = await practiceMailAdmission();
    const fetch = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('must not send'));
    try {
      const f = boundaryFixture();
      f.reserve.mockImplementationOnce(async () => {
        practice.state.manifests = [];
        return {
          id: '22222222-2222-4222-8222-222222222222',
          issuance_id: f.context.issuanceId,
          scope_class: 'SYSTEM_IDENTITY_EMAIL',
          purpose: f.context.purpose,
          state: 'RESERVED',
          provider_reference: null,
          created_at: new Date(),
          updated_at: new Date(),
          initiated_at: null,
          reconciled_at: null,
        };
      });
      const { boundary } = wiring(f, practice.admission);
      await expect(boundary.send(f.context)).resolves.toMatchObject({
        success: false,
      });
      expect(f.cas).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      await practice.close();
    }
  });

  it('bounded pre-send retries exhaust to durable FAILED; timeout remains INDETERMINATE', async () => {
    const practice = await practiceMailAdmission();
    const fetch = jest.spyOn(globalThis, 'fetch');
    fetch.mockRejectedValue(
      Object.assign(new TypeError('fetch failed'), {
        cause: { code: 'ECONNREFUSED' },
      }),
    );
    jest.spyOn(Math, 'random').mockReturnValue(0);
    try {
      const f = boundaryFixture();
      const { boundary, recordOutcome } = wiring(f, practice.admission);
      await expect(boundary.send(f.context)).resolves.toMatchObject({
        effectState: 'FAILED',
      });
      expect(fetch).toHaveBeenCalledTimes(EMAIL_SEND_MAX_ATTEMPTS);
      expect(recordOutcome).toHaveBeenCalledWith(f.current()?.id, 'FAILED');
      expect(
        new Set(
          fetch.mock.calls.map((call) =>
            new Headers(call[1]?.headers).get('Idempotency-Key'),
          ),
        ).size,
      ).toBe(1);
      fetch.mockReset().mockRejectedValue(new Error('timeout'));
      const unknown = wiring(boundaryFixture(), practice.admission);
      await expect(unknown.boundary.send(f.context)).resolves.toMatchObject({
        effectState: 'INDETERMINATE',
      });
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(unknown.recordOutcome).not.toHaveBeenCalled();
    } finally {
      await practice.close();
    }
  });

  it.each([408, 409])(
    'HTTP %s is unknown, never a dead-letter proving non-delivery',
    async (status) => {
      const practice = await practiceMailAdmission();
      jest
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(new Response('{}', { status }));
      try {
        const f = boundaryFixture();
        const { boundary, recordOutcome } = wiring(f, practice.admission);
        await expect(boundary.send(f.context)).resolves.toMatchObject({
          effectState: 'INDETERMINATE',
        });
        expect(recordOutcome).not.toHaveBeenCalled();
      } finally {
        await practice.close();
      }
    },
  );

  it('production without provider selection boots without a mail credential', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.EMAIL_TRANSPORT;
    delete process.env.RESEND_API_KEY;
    const moduleRef = await Test.createTestingModule({
      imports: [EmailModule],
    }).compile();
    try {
      expect(moduleRef.get(EmailService)).toBeInstanceOf(EmailService);
    } finally {
      await moduleRef.close();
    }
  });

  it('configuration at boot never substitutes for admission of an actual send', async () => {
    const practice = await practiceMailAdmission();
    Object.assign(process.env, productionMailEnv());
    try {
      const moduleRef = await Test.createTestingModule({
        imports: [EmailModule],
      })
        .overrideProvider(SystemEmailReleaseAdmission)
        .useValue(practice.admission)
        .compile();
      try {
        expect(moduleRef.get(EmailService)).toBeInstanceOf(EmailService);
      } finally {
        await moduleRef.close();
      }
      practice.state.manifests = [];
      await expect(
        Test.createTestingModule({ imports: [EmailModule] })
          .overrideProvider(SystemEmailReleaseAdmission)
          .useValue(practice.admission)
          .compile().then(async (unadmitted) => {
            try {
              return await unadmitted.get(SystemEmailBoundaryService).send(
                boundaryFixture('ACCOUNT_SETUP_LINK').context,
              );
            } finally { await unadmitted.close(); }
          }),
      ).rejects.toThrow('not available');
    } finally {
      await practice.close();
    }
  });

  it('SMTP is never a production fallback, even with transport admission', async () => {
    const practice = await practiceMailAdmission();
    const smtp = jest.fn();
    try {
      const provider = new SystemEmailSinkProvider(
        () => ({ NODE_ENV: 'production', MAIL_SINK_ENABLED: 'true' }),
        smtp,
        undefined,
        () => practice.admission.transportAdmitted(),
      );
      await expect(
        provider.initiate(
          {
            to: 'identity@example.test',
            from: 'identity@example.test',
            subject: 's',
            html: '',
            text: 't',
          },
          '22222222-2222-4222-8222-222222222222',
        ),
      ).rejects.toThrow('UNAVAILABLE');
      expect(smtp).not.toHaveBeenCalled();
    } finally {
      await practice.close();
    }
  });
});
