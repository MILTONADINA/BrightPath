//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_mfa_enrolment_dto.g.dart';

/// AuthCeremoniesMfaEnrolmentDto
///
/// Properties:
/// * [factorId]
/// * [otpauthUri] - Shown once; never stored or logged
@BuiltValue()
abstract class AuthCeremoniesMfaEnrolmentDto
    implements
        Built<
          AuthCeremoniesMfaEnrolmentDto,
          AuthCeremoniesMfaEnrolmentDtoBuilder
        > {
  @BuiltValueField(wireName: r'factor_id')
  String get factorId;

  /// Shown once; never stored or logged
  @BuiltValueField(wireName: r'otpauth_uri')
  String get otpauthUri;

  AuthCeremoniesMfaEnrolmentDto._();

  factory AuthCeremoniesMfaEnrolmentDto([
    void updates(AuthCeremoniesMfaEnrolmentDtoBuilder b),
  ]) = _$AuthCeremoniesMfaEnrolmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesMfaEnrolmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesMfaEnrolmentDto> get serializer =>
      _$AuthCeremoniesMfaEnrolmentDtoSerializer();
}

class _$AuthCeremoniesMfaEnrolmentDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesMfaEnrolmentDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesMfaEnrolmentDto,
    _$AuthCeremoniesMfaEnrolmentDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesMfaEnrolmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesMfaEnrolmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'factor_id';
    yield serializers.serialize(
      object.factorId,
      specifiedType: const FullType(String),
    );
    yield r'otpauth_uri';
    yield serializers.serialize(
      object.otpauthUri,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuthCeremoniesMfaEnrolmentDto object, {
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
    required AuthCeremoniesMfaEnrolmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'factor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.factorId = valueDes;
          break;
        case r'otpauth_uri':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.otpauthUri = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuthCeremoniesMfaEnrolmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesMfaEnrolmentDtoBuilder();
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
