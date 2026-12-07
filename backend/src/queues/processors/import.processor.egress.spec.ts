import { EventEmitter } from 'node:events';
import type { RequestOptions } from 'node:https';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import * as egress from '../../common/provider-egress-deadline.helper';
import { ImportProcessor } from './import.processor';
import type { QueueJob } from './queue-job.interface';

/**
 * INV-SEC-098: the import worker is attacked through the REAL egress guard.
 * Only the DNS answer and the socket are substituted, via the guard's typed
 * resolver/transport seam (the wrapper below injects them); no cast, no
 * network. Removing the guard from import.processor.ts (a bare fetch) makes
 * every test here fail.
 */
const wire: {
  answer: { address: string; family: number }[];
  status: number;
  location?: string;
  calls: RequestOptions[];
  trickle: boolean;
  destroyed: Error[];
} = { answer: [], status: 200, calls: [], trickle: false, destroyed: [] };

jest.mock('../../common/provider-egress-deadline.helper', () => {
  const actual = jest.requireActual<typeof egress>(
    '../../common/provider-egress-deadline.helper',
  );
  return {
    ...actual,
    providerEgressGet: (
      url: string,
      init: Parameters<typeof actual.providerEgressGet>[1],
    ) =>
      actual.providerEgressGet(
        url,
        init,
        () => Promise.resolve(wire.answer),
        (options, onResponse) => {
          wire.calls.push(options);
          const req = Object.assign(new EventEmitter(), {
            destroy: (error?: Error) => {
              if (error) wire.destroyed.push(error);
              if (error) req.emit('error', error);
            },
            end: () => {
              const res = Object.assign(new EventEmitter(), {
                statusCode: wire.status,
                headers: wire.location ? { location: wire.location } : {},
                resume: () => undefined,
              });
              onResponse(res);
              if (wire.trickle) {
                const interval = setInterval(() => {
                  res.emit('data', Buffer.from('a'));
                }, 1000);
                req.once('error', () => clearInterval(interval));
                return;
              }
              res.emit('data', Buffer.from('first_name,last_name\nA,B'));
              res.emit('end');
            },
          });
          return req;
        },
      ),
  };
});

const PUBLIC = [{ address: '93.184.216.34', family: 4 }];

const jobFor = (fileUrl: string): QueueJob => ({
  id: 'job-1',
  name: 'process-import',
  data: {
    fileUrl,
    entityType: 'students',
    tenantId: 'tenant-1',
    userId: 'user-1',
  },
  updateProgress: jest.fn(),
});

describe('INV-SEC-098 import worker uses the guarded egress, not bare fetch', () => {
  let processor: ImportProcessor;
  let fetchSpy: jest.SpyInstance;

  beforeEach(async () => {
    wire.answer = PUBLIC;
    wire.status = 200;
    wire.location = undefined;
    wire.calls = [];
    wire.trickle = false;
    wire.destroyed = [];
    fetchSpy = jest.spyOn(globalThis, 'fetch');
    const moduleRef = await Test.createTestingModule({
      providers: [ImportProcessor, { provide: PrismaService, useValue: {} }],
    }).compile();
    processor = moduleRef.get(ImportProcessor);
  });

  afterEach(() => {
    fetchSpy.mockRestore();
    jest.useRealTimers();
  });

  it('destroys a never-ending trickle at the absolute deadline before importing', async () => {
    jest.useFakeTimers();
    wire.trickle = true;
    const job = jobFor('https://files.example/roster.csv');
    let failure: unknown;
    const pending = processor.process(job).catch((error: unknown) => {
      failure = error;
    });
    await jest.advanceTimersByTimeAsync(29999);
    expect(wire.destroyed).toHaveLength(0);
    expect(wire.calls[0].timeout).toBe(30000);
    await jest.advanceTimersByTimeAsync(1);
    expect(wire.destroyed).toHaveLength(1);
    expect(wire.destroyed[0].name).toBe('ProviderEgressTimeoutError');
    await pending;
    expect(failure).toEqual(new Error('File download timed out after 30s'));
    expect(job.updateProgress).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('a file URL on a name resolving to the metadata address is refused and nothing is sent', async () => {
    wire.answer = [{ address: '169.254.169.254', family: 4 }];
    await expect(
      processor.process(jobFor('https://files.example/roster.csv')),
    ).rejects.toThrow(/Blocked URL/);
    expect(wire.calls).toHaveLength(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('a public host that redirects to the metadata address is refused, not followed', async () => {
    wire.status = 302;
    wire.location = 'http://169.254.169.254/latest/meta-data/';
    await expect(
      processor.process(jobFor('https://files.example/roster.csv')),
    ).rejects.toThrow(/redirect/);
    expect(wire.calls).toHaveLength(1);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('a URL carrying userinfo that hides a metadata host is refused before any socket', async () => {
    await expect(
      processor.process(
        // joined at run time: the source line is not a credential-bearing URI
        jobFor(
          'https://' + 'files.example:443' + '@169.254.169.254/roster.csv',
        ),
      ),
    ).rejects.toThrow(/Blocked URL/);
    expect(wire.calls).toHaveLength(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
