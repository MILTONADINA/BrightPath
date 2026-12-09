//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/backup_restore_not_undone_item_dto.dart';
import 'package:brightpath_api/src/model/backup_restore_reconciliation_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'backup_restore_result_dto.g.dart';

/// BackupRestoreResultDto
///
/// Properties:
/// * [success]
/// * [restoredTables]
/// * [clearedTables]
/// * [totalRecords]
/// * [notUndone]
/// * [reconciliation]
@BuiltValue()
abstract class BackupRestoreResultDto
    implements Built<BackupRestoreResultDto, BackupRestoreResultDtoBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'restoredTables')
  BuiltList<String> get restoredTables;

  @BuiltValueField(wireName: r'clearedTables')
  BuiltList<String> get clearedTables;

  @BuiltValueField(wireName: r'totalRecords')
  num get totalRecords;

  @BuiltValueField(wireName: r'notUndone')
  BuiltList<BackupRestoreNotUndoneItemDto> get notUndone;

  @BuiltValueField(wireName: r'reconciliation')
  BackupRestoreReconciliationDto get reconciliation;

  BackupRestoreResultDto._();

  factory BackupRestoreResultDto([
    void updates(BackupRestoreResultDtoBuilder b),
  ]) = _$BackupRestoreResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BackupRestoreResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BackupRestoreResultDto> get serializer =>
      _$BackupRestoreResultDtoSerializer();
}

class _$BackupRestoreResultDtoSerializer
    implements PrimitiveSerializer<BackupRestoreResultDto> {
  @override
  final Iterable<Type> types = const [
    BackupRestoreResultDto,
    _$BackupRestoreResultDto,
  ];

  @override
  final String wireName = r'BackupRestoreResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BackupRestoreResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'restoredTables';
    yield serializers.serialize(
      object.restoredTables,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'clearedTables';
    yield serializers.serialize(
      object.clearedTables,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'totalRecords';
    yield serializers.serialize(
      object.totalRecords,
      specifiedType: const FullType(num),
    );
    yield r'notUndone';
    yield serializers.serialize(
      object.notUndone,
      specifiedType: const FullType(BuiltList, [
        FullType(BackupRestoreNotUndoneItemDto),
      ]),
    );
    yield r'reconciliation';
    yield serializers.serialize(
      object.reconciliation,
      specifiedType: const FullType(BackupRestoreReconciliationDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BackupRestoreResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required BackupRestoreResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'restoredTables':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.restoredTables.replace(valueDes);
          break;
        case r'clearedTables':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.clearedTables.replace(valueDes);
          break;
        case r'totalRecords':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalRecords = valueDes;
          break;
        case r'notUndone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BackupRestoreNotUndoneItemDto),
                    ]),
                  )
                  as BuiltList<BackupRestoreNotUndoneItemDto>;
          result.notUndone.replace(valueDes);
          break;
        case r'reconciliation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BackupRestoreReconciliationDto,
                    ),
                  )
                  as BackupRestoreReconciliationDto;
          result.reconciliation.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BackupRestoreResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BackupRestoreResultDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
