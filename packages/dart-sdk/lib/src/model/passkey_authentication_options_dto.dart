//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'passkey_authentication_options_dto.g.dart';

/// PasskeyAuthenticationOptionsDto
///
/// Properties:
/// * [email]
/// * [userId]
@BuiltValue()
abstract class PasskeyAuthenticationOptionsDto
    implements
        Built<
          PasskeyAuthenticationOptionsDto,
          PasskeyAuthenticationOptionsDtoBuilder
        > {
  @BuiltValueField(wireName: r'email')
  String? get email;

  @BuiltValueField(wireName: r'userId')
  String? get userId;

  PasskeyAuthenticationOptionsDto._();

  factory PasskeyAuthenticationOptionsDto([
    void updates(PasskeyAuthenticationOptionsDtoBuilder b),
  ]) = _$PasskeyAuthenticationOptionsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PasskeyAuthenticationOptionsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PasskeyAuthenticationOptionsDto> get serializer =>
      _$PasskeyAuthenticationOptionsDtoSerializer();
}

class _$PasskeyAuthenticationOptionsDtoSerializer
    implements PrimitiveSerializer<PasskeyAuthenticationOptionsDto> {
  @override
  final Iterable<Type> types = const [
    PasskeyAuthenticationOptionsDto,
    _$PasskeyAuthenticationOptionsDto,
  ];

  @override
  final String wireName = r'PasskeyAuthenticationOptionsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PasskeyAuthenticationOptionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.email != null) {
      yield r'email';
      yield serializers.serialize(
        object.email,
        specifiedType: const FullType(String),
      );
    }
    if (object.userId != null) {
      yield r'userId';
      yield serializers.serialize(
        object.userId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PasskeyAuthenticationOptionsDto object, {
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
    required PasskeyAuthenticationOptionsDtoBuilder result,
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
        case r'userId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PasskeyAuthenticationOptionsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PasskeyAuthenticationOptionsDtoBuilder();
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
