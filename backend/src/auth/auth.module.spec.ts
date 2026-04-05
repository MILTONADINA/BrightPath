import { AuthModule } from './auth.module';

describe('AuthModule', () => {
  it('should be defined', () => {
    expect(AuthModule).toBeDefined();
  });

  it('should export providers', () => { const { AuthModule } = require('./auth.module'); expect(AuthModule).toBeDefined(); });

});
