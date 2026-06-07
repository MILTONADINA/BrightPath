import { ExamsMessagesModule } from './exams-messages.module';

describe('ExamsMessagesModule', () => {
  it('should be defined and instantiable', () => {
    expect(ExamsMessagesModule).toBeDefined();
    expect(new ExamsMessagesModule()).toBeInstanceOf(ExamsMessagesModule);
  });

  it('registers all four controllers', () => {
    const controllers = Reflect.getMetadata(
      'controllers',
      ExamsMessagesModule,
    ) as Array<{ name: string }>;
    const names = controllers.map((c) => c.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'TertiaryExamsController',
        'ExamSlotsController',
        'MessagePrefsController',
        'AdminTablesController',
      ]),
    );
  });

  it('registers the data-backed providers', () => {
    const providers = Reflect.getMetadata(
      'providers',
      ExamsMessagesModule,
    ) as Array<{ name: string }>;
    const names = providers.map((p) => p.name);
    expect(names).toEqual(
      expect.arrayContaining(['ExamSlotsService', 'AdminTablesService']),
    );
  });
});
