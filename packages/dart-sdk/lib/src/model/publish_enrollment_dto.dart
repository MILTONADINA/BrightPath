//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_enrollment_dto.g.dart';

/// PublishEnrollmentDto
///
/// Properties:
/// * [intentId] - Client idempotency key. Publication is one-way: a retry returns the published row without a second write.
@BuiltValue()
abstract class PublishEnrollmentDto
    implements Built<PublishEnrollmentDto, PublishEnrollmentDtoBuilder> {
  /// Client idempotency key. Publication is one-way: a retry returns the published row without a second write.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishEnrollmentDto._();

  factory PublishEnrollmentDto([void updates(PublishEnrollmentDtoBuilder b)]) =
      _$PublishEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishEnrollmentDto> get serializer =>
      _$PublishEnrollmentDtoSerializer();
}

class _$PublishEnrollmentDtoSerializer
    implements PrimitiveSerializer<PublishEnrollmentDto> {
  @override
  final Iterable<Type> types = const [
    PublishEnrollmentDto,
    _$PublishEnrollmentDto,
  ];

  @override
  final String wireName = r'PublishEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishEnrollmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishEnrollmentDto object, {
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
    required PublishEnrollmentDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishEnrollmentDtoBuilder();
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
