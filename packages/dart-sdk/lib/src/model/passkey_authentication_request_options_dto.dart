//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/passkey_authentication_public_key_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'passkey_authentication_request_options_dto.g.dart';

/// PasskeyAuthenticationRequestOptionsDto
///
/// Properties:
/// * [publicKey]
@BuiltValue()
abstract class PasskeyAuthenticationRequestOptionsDto
    implements
        Built<
          PasskeyAuthenticationRequestOptionsDto,
          PasskeyAuthenticationRequestOptionsDtoBuilder
        > {
  @BuiltValueField(wireName: r'publicKey')
  PasskeyAuthenticationPublicKeyDto get publicKey;

  PasskeyAuthenticationRequestOptionsDto._();

  factory PasskeyAuthenticationRequestOptionsDto([
    void updates(PasskeyAuthenticationRequestOptionsDtoBuilder b),
  ]) = _$PasskeyAuthenticationRequestOptionsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PasskeyAuthenticationRequestOptionsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PasskeyAuthenticationRequestOptionsDto> get serializer =>
      _$PasskeyAuthenticationRequestOptionsDtoSerializer();
}

class _$PasskeyAuthenticationRequestOptionsDtoSerializer
    implements PrimitiveSerializer<PasskeyAuthenticationRequestOptionsDto> {
  @override
  final Iterable<Type> types = const [
    PasskeyAuthenticationRequestOptionsDto,
    _$PasskeyAuthenticationRequestOptionsDto,
  ];

  @override
  final String wireName = r'PasskeyAuthenticationRequestOptionsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PasskeyAuthenticationRequestOptionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'publicKey';
    yield serializers.serialize(
      object.publicKey,
      specifiedType: const FullType(PasskeyAuthenticationPublicKeyDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PasskeyAuthenticationRequestOptionsDto object, {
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
    required PasskeyAuthenticationRequestOptionsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'publicKey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PasskeyAuthenticationPublicKeyDto,
                    ),
                  )
                  as PasskeyAuthenticationPublicKeyDto;
          result.publicKey.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PasskeyAuthenticationRequestOptionsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PasskeyAuthenticationRequestOptionsDtoBuilder();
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
