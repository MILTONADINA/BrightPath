import { createLogger, format, transports } from 'winston';
import { WinstonModule } from 'nest-winston';

const isProduction = process.env.NODE_ENV === 'production';

export const winstonLogger = createLogger({
  level: isProduction ? 'info' : 'debug',
  format: format.combine(
    format.timestamp({ format: 'YYYY-MM-DDTHH:mm:ss.SSSZ' }),
    format.errors({ stack: !isProduction }),
    format.json(),
  ),
  defaultMeta: {
    service: 'brightpath-backend',
    environment: process.env.NODE_ENV || 'development',
  },
  transports: [
    new transports.Console(),
    // Persistent file transport for production (OWASP A09 — logging to durable sink)
    ...(isProduction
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
