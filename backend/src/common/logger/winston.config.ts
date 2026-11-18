import { createLogger, format, transports } from 'winston';
import { WinstonModule } from 'nest-winston';
import { deviceStatusScrubFormat } from './device-status-scrub.format';

const isProduction = process.env.NODE_ENV === 'production';
// On Vercel (and any serverless host) the filesystem is read-only except
// /tmp, so Winston File transports throw ENOENT at module load and crash the
// whole app on boot. Vercel captures stdout/stderr into its runtime logs, so
// the Console transport is the durable sink there. File transports are kept
// only for long-running container/VM hosts (NODE_ENV=production && !VERCEL).
const isServerless = !!process.env.VERCEL;

export const winstonLogger = createLogger({
  level: isProduction ? 'info' : 'debug',
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DDTHH:mm:ss.SSSZ' }),
    format.errors({ stack: !isProduction }),
    // Feature 81 FR-006: no device-status field reaches a log line.
    deviceStatusScrubFormat(),
    format.json(),
  ),
  defaultMeta: {
    service: 'brightpath-backend',
    environment: process.env.NODE_ENV || 'development',
  },
  transports: [
    new transports.Console(),
    // Persistent file transport for durable container/VM hosts only (OWASP
    // A09). Skipped on serverless, where the FS is read-only and stdout is the
    // captured sink.
    ...(isProduction && !isServerless
      ? [
          new transports.File({
            filename: 'logs/error.log',
            level: 'error',
            maxsize: 10 * 1024 * 1024,
            maxFiles: 5,
          }),
          new transports.File({
            filename: 'logs/combined.log',
            maxsize: 10 * 1024 * 1024,
            maxFiles: 10,
          }),
        ]
      : []),
  ],
});

export const WinstonLoggerModule = WinstonModule.forRoot({
  instance: winstonLogger,
});
