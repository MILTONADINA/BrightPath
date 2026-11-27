import { plainToInstance } from 'class-transformer';
import { LibraryDeskLoanListQueryDto } from './library-reads.dto';

describe('library desk-loan query boolean', () => {
  it('maps true and false and leaves any other value unchanged', () => {
    expect(
      plainToInstance(LibraryDeskLoanListQueryDto, { open: 'true' }).open,
    ).toBe(true);
    expect(
      plainToInstance(LibraryDeskLoanListQueryDto, { open: 'false' }).open,
    ).toBe(false);
    expect(
      plainToInstance(LibraryDeskLoanListQueryDto, { open: 'maybe' }).open,
    ).toBe('maybe');
  });
});
