//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_request_recovery_dto.g.dart';

/// AuthCeremoniesRequestRecoveryDto
///
/// Properties:
/// * [email] - Mailbox to receive the link
@BuiltValue()
abstract class AuthCeremoniesRequestRecoveryDto
    implements
        Built<
          AuthCeremoniesRequestRecoveryDto,
          AuthCeremoniesRequestRecoveryDtoBuilder
        > {
  /// Mailbox to receive the link
  @BuiltValueField(wireName: r'email')
  String get email;

  AuthCeremoniesRequestRecoveryDto._();

  factory AuthCeremoniesRequestRecoveryDto([
    void updates(AuthCeremoniesRequestRecoveryDtoBuilder b),
  ]) = _$AuthCeremoniesRequestRecoveryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesRequestRecoveryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesRequestRecoveryDto> get serializer =>
      _$AuthCeremoniesRequestRecoveryDtoSerializer();
}

class _$AuthCeremoniesRequestRecoveryDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesRequestRecoveryDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesRequestRecoveryDto,
    _$AuthCeremoniesRequestRecoveryDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesRequestRecoveryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesRequestRecoveryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'email';
    yield serializers.serialize(
      object.email,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuthCeremoniesRequestRecoveryDto object, {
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
    required AuthCeremoniesRequestRecoveryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.email = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuthCeremoniesRequestRecoveryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesRequestRecoveryDtoBuilder();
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
