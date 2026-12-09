import { EventEmitter } from 'node:events';
import type { EgressTransport } from './provider-egress.helper';

/** A responsive socket that never finishes its body; activity resets idle time. */
export function tricklingProvider() {
  const calls: Parameters<EgressTransport>[0][] = [];
  const destroyed: Array<Error | undefined> = [];
  const chunks = jest.fn();
  const inactivity = jest.fn();
  const cleanups: Array<() => void> = [];
  const transport: EgressTransport = (options, respond) => {
    calls.push(options);
    let idle: NodeJS.Timeout;
    let interval: NodeJS.Timeout;
    const cleanup = () => {
      clearTimeout(idle);
      clearInterval(interval);
    };
    cleanups.push(cleanup);
    const req = Object.assign(new EventEmitter(), {
      destroy: (error?: Error) => {
        destroyed.push(error);
        cleanup();
        req.emit('error', error);
      },
      end: () => {
        const res = Object.assign(new EventEmitter(), {
          statusCode: 200,
          resume: jest.fn(),
        });
        const resetIdle = () => {
          clearTimeout(idle);
          idle = setTimeout(() => {
            inactivity();
            req.emit('timeout');
          }, Number(options.timeout));
        };
        respond(res);
        resetIdle();
        interval = setInterval(() => {
          chunks();
          res.emit('data', Buffer.from(' '));
          resetIdle();
        }, 1000);
      },
    });
    return req;
  };
  return {
    calls,
    destroyed,
    chunks,
    inactivity,
    transport,
    cleanup: () => cleanups.forEach((cleanup) => cleanup()),
  };
}
