import { Logger } from '@nestjs/common';
import { publicationRouteCases } from './publication-http.cases.spec-helper';
import {
  approvalOf,
  APPROVER,
  AUTHOR,
  publicationHttp,
  valuesOf,
} from './publication-http.spec-helper';

// J120 (feature 04 FR-026, with FR-022 and FR-023): the school's named people
// record and publish programme/period capacity through real routes.

describe('CAPACITY policy set-up routes', () => {
  publicationRouteCases('CAPACITY');

  describe('each programme and period is its own version chain', () => {
    it('answers the latest version of the place a value set names', async () => {
      jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      const http = await publicationHttp();
      const grantId = await http.w.name(APPROVER, 'CAPACITY');
      await http.w.name(AUTHOR, 'CAPACITY');
      const other = {
        ...valuesOf('CAPACITY'),
        programme_id: '50000000-0000-4000-8000-000000000002',
      };
      http.as(AUTHOR);
      await http
        .record('CAPACITY', {
          intent_id: '00000000-0000-4000-8000-0000000000a1',
          ...valuesOf('CAPACITY'),
        })
        .expect(201);
      await http
        .record('CAPACITY', {
          intent_id: '00000000-0000-4000-8000-0000000000a2',
          ...other,
        })
        .expect(201);
      http.as(APPROVER);
      await http
        .publish('CAPACITY', approvalOf('CAPACITY', grantId))
        .expect(201);

      const read = await http.list('CAPACITY').expect(200);
      expect(read.body.data).toMatchObject([
        { programme_id: other.programme_id, current_version: 0 },
        { ...valuesOf('CAPACITY'), current_version: 1 },
      ]);
      await http.close();
    });
  });
});
