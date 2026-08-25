//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'verify_verification_dto.g.dart';

/// VerifyVerificationDto
///
/// Properties:
/// * [userId] - Signup client id (accepted, not persisted)
/// * [email] - Email address to verify
/// * [challengeId] - Opaque verification challenge returned by generate
/// * [code] - The 6-digit code the user received
@BuiltValue()
abstract class VerifyVerificationDto
    implements Built<VerifyVerificationDto, VerifyVerificationDtoBuilder> {
  /// Signup client id (accepted, not persisted)
  @BuiltValueField(wireName: r'userId')
  String get userId;

  /// Email address to verify
  @BuiltValueField(wireName: r'email')
  String get email;

  /// Opaque verification challenge returned by generate
  @BuiltValueField(wireName: r'challengeId')
  String get challengeId;

  /// The 6-digit code the user received
  @BuiltValueField(wireName: r'code')
  String get code;

  VerifyVerificationDto._();

  factory VerifyVerificationDto([
    void updates(VerifyVerificationDtoBuilder b),
  ]) = _$VerifyVerificationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VerifyVerificationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VerifyVerificationDto> get serializer =>
      _$VerifyVerificationDtoSerializer();
}

class _$VerifyVerificationDtoSerializer
    implements PrimitiveSerializer<VerifyVerificationDto> {
  @override
  final Iterable<Type> types = const [
    VerifyVerificationDto,
    _$VerifyVerificationDto,
  ];

  @override
  final String wireName = r'VerifyVerificationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VerifyVerificationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'userId';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'email';
    yield serializers.serialize(
      object.email,
      specifiedType: const FullType(String),
    );
    yield r'challengeId';
    yield serializers.serialize(
      object.challengeId,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    VerifyVerificationDto object, {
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
    required VerifyVerificationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'userId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.email = valueDes;
          break;
        case r'challengeId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.challengeId = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.code = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VerifyVerificationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VerifyVerificationDtoBuilder();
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
