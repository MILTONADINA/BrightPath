import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { defaultMetadataStorage } from 'class-transformer/cjs/storage';
import { RecordBoundariesIssueReportCardDto } from './report-card-issue.dto';

describe('report card issue dto', () => {
  it('resolves lazy swagger and transformer types', () => {
    const props = (
      (Reflect.getMetadata(
        'swagger/apiModelPropertiesArray',
        RecordBoundariesIssueReportCardDto.prototype,
      ) ?? []) as string[]
    ).map((p) => p.replace(/^:/, ''));
    expect(props.length).toBeGreaterThan(0);
    for (const prop of props) {
      const meta = Reflect.getMetadata(
        'swagger/apiModelProperties',
        RecordBoundariesIssueReportCardDto.prototype,
        prop,
      ) as {
        type?: unknown;
      };
      if (
        typeof meta?.type === 'function' &&
        !Function.prototype.toString.call(meta.type).startsWith('class')
      ) {
        expect((meta.type as () => unknown)()).toBeDefined();
      }
      const typed = defaultMetadataStorage.findTypeMetadata(
        RecordBoundariesIssueReportCardDto,
        prop,
      );
      if (typed)
        expect(
          typed.typeFunction({ object: {}, property: prop }),
        ).toBeDefined();
    }
    expect(
      plainToInstance(RecordBoundariesIssueReportCardDto, { locale: 'en' })
        .locale,
    ).toBe('en');
  });
});
