import 'package:brightpath/core/offline/sync_operation.dart';
import 'package:brightpath/core/offline/sync_operation_owner.dart';
import 'package:flutter_test/flutter_test.dart';

SyncOperation _operation({String userId = '', String tenantId = ''}) =>
    SyncOperation(
      id: 'op-1',
      type: SyncOperationType.create,
      table: 'attendance_records',
      entityId: 'record-1',
      data: const {},
      userId: userId,
      tenantId: tenantId,
    );

void main() {
  test('fully captured author survives a later signed-out session', () {
    final operation = _operation(userId: 'teacher-a', tenantId: 'school-a');

    expect(
      stampOperationOwner(
        operation,
        activeUserId: null,
        activeTenantId: null,
      ),
      same(operation),
    );
  });

  test('legacy partial ownership is never completed across accounts', () {
    expect(
      () => stampOperationOwner(
        _operation(userId: 'teacher-a'),
        activeUserId: 'teacher-b',
        activeTenantId: 'school-a',
      ),
      throwsStateError,
    );
  });
}
