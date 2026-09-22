//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/passkey_registration_public_key_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'passkey_registration_creation_options_dto.g.dart';

/// PasskeyRegistrationCreationOptionsDto
///
/// Properties:
/// * [publicKey]
@BuiltValue()
abstract class PasskeyRegistrationCreationOptionsDto
    implements
        Built<
          PasskeyRegistrationCreationOptionsDto,
          PasskeyRegistrationCreationOptionsDtoBuilder
        > {
  @BuiltValueField(wireName: r'publicKey')
  PasskeyRegistrationPublicKeyDto get publicKey;

  PasskeyRegistrationCreationOptionsDto._();

  factory PasskeyRegistrationCreationOptionsDto([
    void updates(PasskeyRegistrationCreationOptionsDtoBuilder b),
  ]) = _$PasskeyRegistrationCreationOptionsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PasskeyRegistrationCreationOptionsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PasskeyRegistrationCreationOptionsDto> get serializer =>
      _$PasskeyRegistrationCreationOptionsDtoSerializer();
}

class _$PasskeyRegistrationCreationOptionsDtoSerializer
    implements PrimitiveSerializer<PasskeyRegistrationCreationOptionsDto> {
  @override
  final Iterable<Type> types = const [
    PasskeyRegistrationCreationOptionsDto,
    _$PasskeyRegistrationCreationOptionsDto,
  ];

  @override
  final String wireName = r'PasskeyRegistrationCreationOptionsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PasskeyRegistrationCreationOptionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'publicKey';
    yield serializers.serialize(
      object.publicKey,
      specifiedType: const FullType(PasskeyRegistrationPublicKeyDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PasskeyRegistrationCreationOptionsDto object, {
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
    required PasskeyRegistrationCreationOptionsDtoBuilder result,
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
                      PasskeyRegistrationPublicKeyDto,
                    ),
                  )
                  as PasskeyRegistrationPublicKeyDto;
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
  PasskeyRegistrationCreationOptionsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PasskeyRegistrationCreationOptionsDtoBuilder();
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
