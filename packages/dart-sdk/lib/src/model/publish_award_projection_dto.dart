//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_award_projection_dto.g.dart';

/// PublishAwardProjectionDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [studentId]
/// * [awardCode]
@BuiltValue()
abstract class PublishAwardProjectionDto
    implements
        Built<PublishAwardProjectionDto, PublishAwardProjectionDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'award_code')
  String get awardCode;

  PublishAwardProjectionDto._();

  factory PublishAwardProjectionDto([
    void updates(PublishAwardProjectionDtoBuilder b),
  ]) = _$PublishAwardProjectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishAwardProjectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishAwardProjectionDto> get serializer =>
      _$PublishAwardProjectionDtoSerializer();
}

class _$PublishAwardProjectionDtoSerializer
    implements PrimitiveSerializer<PublishAwardProjectionDto> {
  @override
  final Iterable<Type> types = const [
    PublishAwardProjectionDto,
    _$PublishAwardProjectionDto,
  ];

  @override
  final String wireName = r'PublishAwardProjectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishAwardProjectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'award_code';
    yield serializers.serialize(
      object.awardCode,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishAwardProjectionDto object, {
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
    required PublishAwardProjectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'award_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishAwardProjectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishAwardProjectionDtoBuilder();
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
