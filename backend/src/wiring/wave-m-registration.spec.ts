/**
 * Wiring wave m: AppModule imports the aggregate module, and doing so mounts
 * each conduct authority controller exactly once.
 */
import { ConfigModule } from '@nestjs/config';
import { readModuleGraph } from '../release-artifact/release-artifact-graph';
import { ConductAuthorityController } from '../disciplinary/conduct/conduct-authority.controller';
import { ConductSafetyAssignmentController } from '../disciplinary/conduct/conduct-safety-assignment.controller';

// AppModule validates production configuration as soon as it is imported. Only
// decorator metadata is read here, so no invented credentials are supplied.
const configForRoot = jest
  .spyOn(ConfigModule, 'forRoot')
  .mockReturnValue(Promise.resolve({ module: ConfigModule }));
const { AppModule } =
  jest.requireActual<typeof import('../app.module')>('../app.module');

afterAll(() => configForRoot.mockRestore());

it('AppModule imports the wave m aggregate module', () => {
  const imports: unknown[] = Reflect.getMetadata('imports', AppModule);
  expect(
    imports.map((entry) => (typeof entry === 'function' ? entry.name : '')),
  ).toContain('WaveMWiringModule');
});

it('mounts each conduct authority controller once in the application graph', () => {
  const { controllers } = readModuleGraph(AppModule);
  for (const controller of [
    ConductAuthorityController,
    ConductSafetyAssignmentController,
  ])
    expect(
      controllers.filter((mounted) => mounted === controller),
    ).toHaveLength(1);
});
