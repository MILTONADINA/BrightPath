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

  it('should export WinstonLoggerModule', () => {
    const { WinstonLoggerModule } = require('./winston.config');
    expect(WinstonLoggerModule).toBeDefined();
  });

});
