import { ForwardReference } from '@nestjs/common';
import { QueueModule } from './queue.module';
import { ReportCardsModule } from '../academic/report-cards/report-cards.module';

describe('QueueModule', () => {
  it('should be defined', () => {
    expect(QueueModule).toBeDefined();
  });

  it('should have a static forRoot method', () => {
    expect(typeof QueueModule.forRoot).toBe('function');
  });

  it('lazily resolves ReportCardsModule via its forwardRef import', () => {
    const imports: unknown[] =
      Reflect.getMetadata('imports', QueueModule) ?? [];
    const fwd = imports.find(
      (imp): imp is ForwardReference =>
        !!imp &&
        typeof imp === 'object' &&
        typeof (imp as ForwardReference).forwardRef === 'function',
    );
    expect(fwd).toBeDefined();
    expect(fwd!.forwardRef()).toBe(ReportCardsModule);
  });

  describe('forRoot()', () => {
    it('returns a DynamicModule pointing at QueueModule (no Redis branching)', () => {
      const result = QueueModule.forRoot();
      expect(result).toBeDefined();
      expect(result.module).toBe(QueueModule);
    });

    it('is deterministic regardless of REDIS_ENABLED', () => {
      const original = process.env.REDIS_ENABLED;
      try {
        process.env.REDIS_ENABLED = 'true';
        const a = QueueModule.forRoot();
        process.env.REDIS_ENABLED = 'false';
        const b = QueueModule.forRoot();
        delete process.env.REDIS_ENABLED;
        const c = QueueModule.forRoot();
        expect(a.module).toBe(QueueModule);
        expect(b.module).toBe(QueueModule);
        expect(c.module).toBe(QueueModule);
      } finally {
        if (original === undefined) delete process.env.REDIS_ENABLED;
        else process.env.REDIS_ENABLED = original;
      }
    });
  });
});
