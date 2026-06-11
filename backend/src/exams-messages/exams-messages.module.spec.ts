import { ExamsMessagesModule } from './exams-messages.module';

describe('ExamsMessagesModule', () => {
  it('should be defined and instantiable', () => {
    expect(ExamsMessagesModule).toBeDefined();
    expect(new ExamsMessagesModule()).toBeInstanceOf(ExamsMessagesModule);
  });

  it('registers its controllers', () => {
    const controllers = Reflect.getMetadata(
      'controllers',
      ExamsMessagesModule,
    ) as Array<{ name: string }>;
    const names = controllers.map((c) => c.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'MessagePrefsController',
        'AdminTablesController',
      ]),
    );
    // TertiaryExamsController was removed — its periods/timetable reads are
    // now served by UniversityExamsController with real queries.
    expect(names).not.toContain('TertiaryExamsController');
    // F-017 dedup: ExamSlotsController was deleted (it shadowed the role-gated
    // ExamTimetableSlotsController). It must no longer be registered here.
    expect(names).not.toContain('ExamSlotsController');
  });

  it('registers the data-backed providers', () => {
    const providers = Reflect.getMetadata(
      'providers',
      ExamsMessagesModule,
    ) as Array<{ name: string }>;
    const names = providers.map((p) => p.name);
    expect(names).toEqual(expect.arrayContaining(['AdminTablesService']));
    expect(names).not.toContain('ExamSlotsService');
  });
});
