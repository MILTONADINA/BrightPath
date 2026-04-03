import { Test, TestingModule } from '@nestjs/testing';
import { EventsService } from './events.service';

describe('EventsService', () => {
  let service: EventsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [EventsService],
    }).compile();

    service = module.get<EventsService>(EventsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('subscribe', () => {
    it('should return an observable for a connected client', () => {
      const observable = service.subscribe('client-1', 'user-1', 'tenant-1');

      expect(observable).toBeDefined();
      expect(observable.subscribe).toBeDefined();
    });
  });

  describe('emit', () => {
    it('should broadcast events to subscribed clients of the same tenant', (done) => {
      const observable = service.subscribe('client-1', 'user-1', 'tenant-1');

      observable.subscribe((event) => {
        expect(event).toBeDefined();
        done();
      });

      service.emit({
        type: 'new_notification',
        tenantId: 'tenant-1',
        data: { message: 'test' },
      });
    });
  });
});
