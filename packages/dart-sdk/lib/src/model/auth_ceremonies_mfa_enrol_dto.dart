//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_mfa_enrol_dto.g.dart';

/// AuthCeremoniesMfaEnrolDto
///
/// Properties:
/// * [factorType] - Only 'totp' is approved
/// * [friendlyName]
/// * [intentId]
@BuiltValue()
abstract class AuthCeremoniesMfaEnrolDto
    implements
        Built<AuthCeremoniesMfaEnrolDto, AuthCeremoniesMfaEnrolDtoBuilder> {
  /// Only 'totp' is approved
  @BuiltValueField(wireName: r'factor_type')
  String get factorType;

  @BuiltValueField(wireName: r'friendly_name')
  String get friendlyName;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AuthCeremoniesMfaEnrolDto._();

  factory AuthCeremoniesMfaEnrolDto([
    void updates(AuthCeremoniesMfaEnrolDtoBuilder b),
  ]) = _$AuthCeremoniesMfaEnrolDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesMfaEnrolDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesMfaEnrolDto> get serializer =>
      _$AuthCeremoniesMfaEnrolDtoSerializer();
}

class _$AuthCeremoniesMfaEnrolDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesMfaEnrolDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesMfaEnrolDto,
    _$AuthCeremoniesMfaEnrolDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesMfaEnrolDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesMfaEnrolDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'factor_type';
    yield serializers.serialize(
      object.factorType,
      specifiedType: const FullType(String),
    );
    yield r'friendly_name';
    yield serializers.serialize(
      object.friendlyName,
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
    AuthCeremoniesMfaEnrolDto object, {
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
    required AuthCeremoniesMfaEnrolDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'factor_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.factorType = valueDes;
          break;
        case r'friendly_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.friendlyName = valueDes;
          break;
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
  AuthCeremoniesMfaEnrolDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesMfaEnrolDtoBuilder();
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
