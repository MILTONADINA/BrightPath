//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_record_publish_dto.g.dart';

/// SchoolRecordPublishDto
///
/// Properties:
/// * [schoolId] - School leaf organization id
/// * [intentId] - Idempotency key of this write
@BuiltValue()
abstract class SchoolRecordPublishDto
    implements Built<SchoolRecordPublishDto, SchoolRecordPublishDtoBuilder> {
  /// School leaf organization id
  @BuiltValueField(wireName: r'school_id')
  String get schoolId;

  /// Idempotency key of this write
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  SchoolRecordPublishDto._();

  factory SchoolRecordPublishDto(
          [void updates(SchoolRecordPublishDtoBuilder b)]) =
      _$SchoolRecordPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolRecordPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolRecordPublishDto> get serializer =>
      _$SchoolRecordPublishDtoSerializer();
}

class _$SchoolRecordPublishDtoSerializer
    implements PrimitiveSerializer<SchoolRecordPublishDto> {
  @override
  final Iterable<Type> types = const [
    SchoolRecordPublishDto,
    _$SchoolRecordPublishDto
  ];

  @override
  final String wireName = r'SchoolRecordPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolRecordPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'school_id';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolRecordPublishDto object, {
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
    required SchoolRecordPublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'school_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schoolId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolRecordPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolRecordPublishDtoBuilder();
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
