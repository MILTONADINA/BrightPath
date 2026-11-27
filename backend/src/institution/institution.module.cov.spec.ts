import { InstitutionModule } from './institution.module';
import { InstitutionLevelAdmissionMiddleware } from './institution-level-admission.middleware';

describe('InstitutionModule', () => {
  it('applies profile admission to every institution controller', () => {
    const forRoutes = jest.fn();
    const consumer = {
      apply: jest.fn(() => ({ forRoutes })),
    };
    new InstitutionModule().configure(consumer as never);
    expect(consumer.apply).toHaveBeenCalledWith(
      InstitutionLevelAdmissionMiddleware,
    );
    expect(forRoutes).toHaveBeenCalled();
    expect(forRoutes.mock.calls[0].length).toBeGreaterThan(0);
  });
});
