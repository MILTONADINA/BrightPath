import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateSessionDto, UpdateSessionDto } from './activities.dto';

const errorsFor = <T extends object>(cls: new () => T, body: object) =>
  validateSync(plainToInstance(cls, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

describe('session status on the wire', () => {
  it('rejects cancelling through PATCH (the cancel route needs a reason)', () => {
    expect(errorsFor(UpdateSessionDto, { status: 'cancelled' })).not.toEqual(
      [],
    );
  });

  it('rejects an arbitrary status string on PATCH', () => {
    expect(errorsFor(UpdateSessionDto, { status: 'whatever' })).not.toEqual([]);
  });

  it('still accepts scheduled and completed on PATCH', () => {
    expect(errorsFor(UpdateSessionDto, { status: 'completed' })).toEqual([]);
    expect(errorsFor(UpdateSessionDto, { status: 'scheduled' })).toEqual([]);
  });

  it('rejects creating a session already cancelled', () => {
    expect(
      errorsFor(CreateSessionDto, {
        session_date: '2026-10-25',
        status: 'cancelled',
      }),
    ).not.toEqual([]);
  });
});
