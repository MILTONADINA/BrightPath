import 'reflect-metadata';
import {
  Controller,
  Get,
  Injectable,
  Module,
  forwardRef,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateAppEnv } from '../app-env-validation';
import {
  discoverExecutableRegistrations,
  neutralizeEnvValidation,
  readModuleGraph,
} from './release-artifact-graph';

@Controller('graph-probe')
class GraphProbeController {
  @Get('ping')
  ping(): string {
    return 'ok';
  }
}

@Injectable()
class GraphProbeProvider {
  run(): void {}
}

@Module({
  controllers: [GraphProbeController],
  providers: [GraphProbeProvider],
})
class ProbeModule {}

@Module({ imports: [ProbeModule] })
class ProbeRootModule {}

@Module({ imports: [ProbeModule], controllers: [GraphProbeController] })
class DeclaringRootModule {}

@Module({ controllers: [GraphProbeController] })
class DynamicProbeModule {
  static forRoot(): { module: typeof DynamicProbeModule } {
    return { module: DynamicProbeModule };
  }
}

@Module({ controllers: [GraphProbeController] })
class ForwardRefDeclaringModule {}

@Module({
  imports: [forwardRef(() => ForwardRefDeclaringModule)],
})
class ForwardRefRootModule {}

describe('RELEASE-AUTH-AC-001 LB-06-F15 compiled module graph reader', () => {
  it('collects the controllers and providers of nested imports', () => {
    const graph = readModuleGraph(ProbeRootModule);
    expect(graph.controllers).toEqual([GraphProbeController]);
    expect(graph.providers).toContain(GraphProbeProvider);
  });

  it('reads controllers a dynamic registration declares through its module class', () => {
    // QueueModule.forRoot() returns `{ module: QueueModule }` with no
    // controllers of its own; the static declaration still owns them.
    const graph = readModuleGraph(DynamicProbeModule.forRoot());
    expect(graph.controllers).toEqual([GraphProbeController]);
  });

  it('unwraps forwardRef wiring and visits a shared module once', () => {
    const graph = readModuleGraph(ForwardRefRootModule);
    expect(graph.controllers).toEqual([GraphProbeController]);
    const shared = readModuleGraph({
      module: ProbeModule,
      imports: [ProbeModule, ProbeModule],
    });
    expect(shared.controllers).toHaveLength(1);
  });

  it('keeps a controller that two modules declare, as Nest registers it twice', () => {
    const graph = readModuleGraph(DeclaringRootModule);
    expect(graph.controllers).toEqual([
      GraphProbeController,
      GraphProbeController,
    ]);
  });

  it('collects class providers declared as useClass objects', () => {
    const graph = readModuleGraph({
      module: ProbeModule,
      providers: [{ provide: 'GRAPH_PROBE', useClass: GraphProbeProvider }],
    });
    expect(graph.providers).toContainEqual({
      provide: 'GRAPH_PROBE',
      useClass: GraphProbeProvider,
    });
  });
});

describe('RELEASE-AUTH-AC-001 LB-06-F15 non-HTTP executable registrations', () => {
  it('discovers a scheduled handler without constructing the provider', () => {
    Reflect.defineMetadata(
      'SCHEDULE_CRON_OPTIONS',
      { name: 'nightly-reconcile' },
      GraphProbeProvider.prototype.run,
    );
    const registrations = discoverExecutableRegistrations([GraphProbeProvider]);
    Reflect.deleteMetadata(
      'SCHEDULE_CRON_OPTIONS',
      GraphProbeProvider.prototype.run,
    );
    expect(registrations).toEqual([
      {
        kind: 'cron',
        name: 'nightly-reconcile',
        method: 'run',
        target: expect.anything(),
      },
    ]);
    expect(typeof registrations[0].target.run).toBe('function');
  });

  it('discovers an event listener and falls back to the class.method name', () => {
    Reflect.defineMetadata(
      'EVENT_LISTENER_METADATA',
      { event: 'user.created' },
      GraphProbeProvider.prototype.run,
    );
    const registrations = discoverExecutableRegistrations([
      GraphProbeProvider,
      [{ provide: 'GRAPH_PROBE', useClass: GraphProbeProvider }, null],
    ]);
    Reflect.deleteMetadata(
      'EVENT_LISTENER_METADATA',
      GraphProbeProvider.prototype.run,
    );
    expect(registrations).toEqual([
      {
        kind: 'event',
        name: 'user.created',
        method: 'run',
        target: expect.anything(),
      },
    ]);
    expect(
      discoverExecutableRegistrations([
        [{ provide: 'X', useFactory: () => 1 }],
      ]),
    ).toEqual([]);
  });

  it('reports no registration when the graph declares no in-process handler', () => {
    expect(discoverExecutableRegistrations([GraphProbeProvider, null])).toEqual(
      [],
    );
  });
});

describe('RELEASE-AUTH-AC-001 environment neutralisation', () => {
  it('prevents @nestjs/config from validating secrets while the graph loads', async () => {
    const original = ConfigModule.forRoot;
    try {
      expect(() => validateAppEnv({})).toThrow(/Config validation error/);
      neutralizeEnvValidation();
      const dynamicModule = await ConfigModule.forRoot();
      expect(dynamicModule).toEqual({
        module: ConfigModule,
        global: true,
        providers: [],
        exports: [],
      });
    } finally {
      ConfigModule.forRoot = original;
    }
  });
});
