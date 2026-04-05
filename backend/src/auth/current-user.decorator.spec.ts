import { CurrentUser } from './current-user.decorator';

describe('CurrentUser decorator', () => {
  it('should be defined as a function', () => {
    expect(CurrentUser).toBeDefined();
    expect(typeof CurrentUser).toBe('function');
  });

  it('should create a parameter decorator', () => {
    const decorator = CurrentUser();
    expect(decorator).toBeDefined();
  });

  it('should be a valid decorator factory', () => {
    const { CurrentUser } = require('./current-user.decorator');
    expect(typeof CurrentUser).toBe('function');
  });

});
