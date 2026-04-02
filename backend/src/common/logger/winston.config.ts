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
  transports: [new transports.Console()],
});

export const WinstonLoggerModule = WinstonModule.forRoot({
  instance: winstonLogger,
});
