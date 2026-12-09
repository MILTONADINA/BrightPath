//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'join_waitlist_dto.g.dart';

/// JoinWaitlistDto
///
/// Properties:
/// * [intentId] - Idempotency key for this placement
/// * [organizationId]
/// * [offeringId] - Published offering
/// * [studentId]
/// * [rank] - Explicit position under the approved priority policy; unique per offering, never assumed first-come
@BuiltValue()
abstract class JoinWaitlistDto
    implements Built<JoinWaitlistDto, JoinWaitlistDtoBuilder> {
  /// Idempotency key for this placement
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Published offering
  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Explicit position under the approved priority policy; unique per offering, never assumed first-come
  @BuiltValueField(wireName: r'rank')
  num get rank;

  JoinWaitlistDto._();

  factory JoinWaitlistDto([void updates(JoinWaitlistDtoBuilder b)]) =
      _$JoinWaitlistDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(JoinWaitlistDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<JoinWaitlistDto> get serializer =>
      _$JoinWaitlistDtoSerializer();
}

class _$JoinWaitlistDtoSerializer
    implements PrimitiveSerializer<JoinWaitlistDto> {
  @override
  final Iterable<Type> types = const [JoinWaitlistDto, _$JoinWaitlistDto];

  @override
  final String wireName = r'JoinWaitlistDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    JoinWaitlistDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'rank';
    yield serializers.serialize(
      object.rank,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    JoinWaitlistDto object, {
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
    required JoinWaitlistDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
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
        case r'rank':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.rank = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  JoinWaitlistDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = JoinWaitlistDtoBuilder();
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
