//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrolment_batch_item_dto.g.dart';

/// EnrolmentBatchItemDto
///
/// Properties:
/// * [itemId]
/// * [learnerId]
/// * [learnerNumber]
/// * [prerequisiteRecordId] - Omit to authorize the existing learner record at commit; the published policy must list EXISTING_LEARNER_RECORD
@BuiltValue()
abstract class EnrolmentBatchItemDto
    implements Built<EnrolmentBatchItemDto, EnrolmentBatchItemDtoBuilder> {
  @BuiltValueField(wireName: r'item_id')
  String get itemId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'learner_number')
  String get learnerNumber;

  /// Omit to authorize the existing learner record at commit; the published policy must list EXISTING_LEARNER_RECORD
  @BuiltValueField(wireName: r'prerequisite_record_id')
  String? get prerequisiteRecordId;

  EnrolmentBatchItemDto._();

  factory EnrolmentBatchItemDto(
      [void updates(EnrolmentBatchItemDtoBuilder b)]) = _$EnrolmentBatchItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrolmentBatchItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolmentBatchItemDto> get serializer =>
      _$EnrolmentBatchItemDtoSerializer();
}

class _$EnrolmentBatchItemDtoSerializer
    implements PrimitiveSerializer<EnrolmentBatchItemDto> {
  @override
  final Iterable<Type> types = const [
    EnrolmentBatchItemDto,
    _$EnrolmentBatchItemDto
  ];

  @override
  final String wireName = r'EnrolmentBatchItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolmentBatchItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'item_id';
    yield serializers.serialize(
      object.itemId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'learner_number';
    yield serializers.serialize(
      object.learnerNumber,
      specifiedType: const FullType(String),
    );
    if (object.prerequisiteRecordId != null) {
      yield r'prerequisite_record_id';
      yield serializers.serialize(
        object.prerequisiteRecordId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrolmentBatchItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EnrolmentBatchItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'item_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.itemId = valueDes;
          break;
        case r'learner_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learnerId = valueDes;
          break;
        case r'learner_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learnerNumber = valueDes;
          break;
        case r'prerequisite_record_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.prerequisiteRecordId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrolmentBatchItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrolmentBatchItemDtoBuilder();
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
