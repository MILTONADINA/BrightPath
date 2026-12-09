//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'auth_ceremonies_recovery_accepted_dto.g.dart';

/// AuthCeremoniesRecoveryAcceptedDto
///
/// Properties:
/// * [accepted] - Always true; identical whether or not an account exists
@BuiltValue()
abstract class AuthCeremoniesRecoveryAcceptedDto
    implements
        Built<
          AuthCeremoniesRecoveryAcceptedDto,
          AuthCeremoniesRecoveryAcceptedDtoBuilder
        > {
  /// Always true; identical whether or not an account exists
  @BuiltValueField(wireName: r'accepted')
  bool get accepted;

  AuthCeremoniesRecoveryAcceptedDto._();

  factory AuthCeremoniesRecoveryAcceptedDto([
    void updates(AuthCeremoniesRecoveryAcceptedDtoBuilder b),
  ]) = _$AuthCeremoniesRecoveryAcceptedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuthCeremoniesRecoveryAcceptedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuthCeremoniesRecoveryAcceptedDto> get serializer =>
      _$AuthCeremoniesRecoveryAcceptedDtoSerializer();
}

class _$AuthCeremoniesRecoveryAcceptedDtoSerializer
    implements PrimitiveSerializer<AuthCeremoniesRecoveryAcceptedDto> {
  @override
  final Iterable<Type> types = const [
    AuthCeremoniesRecoveryAcceptedDto,
    _$AuthCeremoniesRecoveryAcceptedDto,
  ];

  @override
  final String wireName = r'AuthCeremoniesRecoveryAcceptedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuthCeremoniesRecoveryAcceptedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'accepted';
    yield serializers.serialize(
      object.accepted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AuthCeremoniesRecoveryAcceptedDto object, {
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
    required AuthCeremoniesRecoveryAcceptedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'accepted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.accepted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AuthCeremoniesRecoveryAcceptedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuthCeremoniesRecoveryAcceptedDtoBuilder();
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
