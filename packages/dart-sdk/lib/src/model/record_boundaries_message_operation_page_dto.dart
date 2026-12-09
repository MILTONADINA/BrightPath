//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/record_boundaries_message_recipient_operation_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_boundaries_message_snapshot_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_message_operation_page_dto.g.dart';

/// RecordBoundariesMessageOperationPageDto
///
/// Properties:
/// * [snapshot]
/// * [items]
/// * [nextCursor]
@BuiltValue()
abstract class RecordBoundariesMessageOperationPageDto
    implements
        Built<
          RecordBoundariesMessageOperationPageDto,
          RecordBoundariesMessageOperationPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'snapshot')
  RecordBoundariesMessageSnapshotDto get snapshot;

  @BuiltValueField(wireName: r'items')
  BuiltList<RecordBoundariesMessageRecipientOperationDto> get items;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  RecordBoundariesMessageOperationPageDto._();

  factory RecordBoundariesMessageOperationPageDto([
    void updates(RecordBoundariesMessageOperationPageDtoBuilder b),
  ]) = _$RecordBoundariesMessageOperationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesMessageOperationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesMessageOperationPageDto> get serializer =>
      _$RecordBoundariesMessageOperationPageDtoSerializer();
}

class _$RecordBoundariesMessageOperationPageDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesMessageOperationPageDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesMessageOperationPageDto,
    _$RecordBoundariesMessageOperationPageDto,
  ];

  @override
  final String wireName = r'RecordBoundariesMessageOperationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesMessageOperationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'snapshot';
    yield serializers.serialize(
      object.snapshot,
      specifiedType: const FullType(RecordBoundariesMessageSnapshotDto),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(RecordBoundariesMessageRecipientOperationDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesMessageOperationPageDto object, {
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
    required RecordBoundariesMessageOperationPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'snapshot':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesMessageSnapshotDto,
                    ),
                  )
                  as RecordBoundariesMessageSnapshotDto;
          result.snapshot.replace(valueDes);
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RecordBoundariesMessageRecipientOperationDto),
                    ]),
                  )
                  as BuiltList<RecordBoundariesMessageRecipientOperationDto>;
          result.items.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesMessageOperationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesMessageOperationPageDtoBuilder();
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
