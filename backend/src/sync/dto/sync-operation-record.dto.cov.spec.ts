import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import {
  SyncOperationRecordDto,
  SyncOperationAuthorityTupleDto,
} from './sync-operation-record.dto';

describe('sync operation captured authority', () => {
  it('builds the nested authority tuple', () => {
    const dto = plainToInstance(SyncOperationRecordDto, {
      captured_authority: { actor_id: 'actor-1' },
    });
    expect(dto.captured_authority).toBeInstanceOf(
      SyncOperationAuthorityTupleDto,
    );
  });
});
