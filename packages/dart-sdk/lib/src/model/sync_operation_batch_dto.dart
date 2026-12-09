//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/sync_operation_record_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_operation_batch_dto.g.dart';

/// SyncOperationBatchDto
///
/// Properties:
/// * [items] - Generated operation records, processed independently. An item whose operation_id is not in the catalogue gets UNSUPPORTED_VERSION alone; its neighbours are processed
@BuiltValue()
abstract class SyncOperationBatchDto
    implements Built<SyncOperationBatchDto, SyncOperationBatchDtoBuilder> {
  /// Generated operation records, processed independently. An item whose operation_id is not in the catalogue gets UNSUPPORTED_VERSION alone; its neighbours are processed
  @BuiltValueField(wireName: r'items')
  BuiltList<SyncOperationRecordDto> get items;

  SyncOperationBatchDto._();

  factory SyncOperationBatchDto([
    void updates(SyncOperationBatchDtoBuilder b),
  ]) = _$SyncOperationBatchDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncOperationBatchDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncOperationBatchDto> get serializer =>
      _$SyncOperationBatchDtoSerializer();
}

class _$SyncOperationBatchDtoSerializer
    implements PrimitiveSerializer<SyncOperationBatchDto> {
  @override
  final Iterable<Type> types = const [
    SyncOperationBatchDto,
    _$SyncOperationBatchDto,
  ];

  @override
  final String wireName = r'SyncOperationBatchDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncOperationBatchDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(SyncOperationRecordDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncOperationBatchDto object, {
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
    required SyncOperationBatchDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(SyncOperationRecordDto),
                    ]),
                  )
                  as BuiltList<SyncOperationRecordDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncOperationBatchDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncOperationBatchDtoBuilder();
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
