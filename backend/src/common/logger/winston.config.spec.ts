describe('winstonLogger', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    jest.resetModules();
  });

  it('should be defined and export a logger instance', () => {
    const { winstonLogger } = require('./winston.config');
    expect(winstonLogger).toBeDefined();
    expect(typeof winstonLogger.info).toBe('function');
    expect(typeof winstonLogger.error).toBe('function');
    expect(typeof winstonLogger.debug).toBe('function');
  });

  it('should have "debug" level in non-production environment', () => {
    process.env.NODE_ENV = 'development';
    jest.resetModules();
    const { winstonLogger } = require('./winston.config');
    expect(winstonLogger.level).toBe('debug');
  });

  it('should have "info" level in production environment', () => {
    process.env.NODE_ENV = 'production';
    jest.resetModules();
    const { winstonLogger } = require('./winston.config');
    expect(winstonLogger.level).toBe('info');
  });

  // With NODE_ENV unset the module itself (not a copy of its expression, as
  // the former block asserted) runs at debug level, labels its lines
  // 'development' and keeps stdout as the only sink.
  it('with NODE_ENV unset logs at debug, labels development and writes only to the console', () => {
    delete process.env.NODE_ENV;
    jest.resetModules();
    const winston: typeof import('winston') = require('winston');
    const config: typeof import('./winston.config') = require('./winston.config');
    expect(config.winstonLogger.level).toBe('debug');
    expect(config.winstonLogger.defaultMeta).toEqual({
      service: 'brightpath-backend',
      environment: 'development',
    });
    expect(config.winstonLogger.transports).toHaveLength(1);
    expect(config.winstonLogger.transports[0]).toBeInstanceOf(
      winston.transports.Console,
    );
  });

  it('WinstonLoggerModule is the nest-winston module bound to that logger', () => {
    // Same module registry as the config (afterEach resets it).
    const nestWinston: typeof import('nest-winston') = require('nest-winston');
    const config: typeof import('./winston.config') = require('./winston.config');
    expect(config.WinstonLoggerModule.module).toBe(nestWinston.WinstonModule);
  });
});
