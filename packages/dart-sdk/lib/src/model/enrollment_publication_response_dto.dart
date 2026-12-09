//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrollment_publication_response_dto.g.dart';

/// EnrollmentPublicationResponseDto
///
/// Properties:
/// * [id]
/// * [grade]
/// * [publishedAt]
/// * [publishIntentId]
@BuiltValue()
abstract class EnrollmentPublicationResponseDto
    implements
        Built<
          EnrollmentPublicationResponseDto,
          EnrollmentPublicationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'grade')
  String? get grade;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'publish_intent_id')
  String? get publishIntentId;

  EnrollmentPublicationResponseDto._();

  factory EnrollmentPublicationResponseDto([
    void updates(EnrollmentPublicationResponseDtoBuilder b),
  ]) = _$EnrollmentPublicationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrollmentPublicationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrollmentPublicationResponseDto> get serializer =>
      _$EnrollmentPublicationResponseDtoSerializer();
}

class _$EnrollmentPublicationResponseDtoSerializer
    implements PrimitiveSerializer<EnrollmentPublicationResponseDto> {
  @override
  final Iterable<Type> types = const [
    EnrollmentPublicationResponseDto,
    _$EnrollmentPublicationResponseDto,
  ];

  @override
  final String wireName = r'EnrollmentPublicationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrollmentPublicationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'grade';
    yield object.grade == null
        ? null
        : serializers.serialize(
            object.grade,
            specifiedType: const FullType.nullable(String),
          );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'publish_intent_id';
    yield object.publishIntentId == null
        ? null
        : serializers.serialize(
            object.publishIntentId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrollmentPublicationResponseDto object, {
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
    required EnrollmentPublicationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'grade':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.grade = valueDes;
          break;
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        case r'publish_intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.publishIntentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrollmentPublicationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrollmentPublicationResponseDtoBuilder();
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
