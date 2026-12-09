//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'passkey_authenticator_selection_dto.g.dart';

/// PasskeyAuthenticatorSelectionDto
///
/// Properties:
/// * [residentKey]
/// * [requireResidentKey]
/// * [userVerification]
@BuiltValue()
abstract class PasskeyAuthenticatorSelectionDto
    implements
        Built<
          PasskeyAuthenticatorSelectionDto,
          PasskeyAuthenticatorSelectionDtoBuilder
        > {
  @BuiltValueField(wireName: r'residentKey')
  PasskeyAuthenticatorSelectionDtoResidentKeyEnum get residentKey;
  // enum residentKeyEnum {  required,  };

  @BuiltValueField(wireName: r'requireResidentKey')
  bool get requireResidentKey;

  @BuiltValueField(wireName: r'userVerification')
  PasskeyAuthenticatorSelectionDtoUserVerificationEnum get userVerification;
  // enum userVerificationEnum {  required,  };

  PasskeyAuthenticatorSelectionDto._();

  factory PasskeyAuthenticatorSelectionDto([
    void updates(PasskeyAuthenticatorSelectionDtoBuilder b),
  ]) = _$PasskeyAuthenticatorSelectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PasskeyAuthenticatorSelectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PasskeyAuthenticatorSelectionDto> get serializer =>
      _$PasskeyAuthenticatorSelectionDtoSerializer();
}

class _$PasskeyAuthenticatorSelectionDtoSerializer
    implements PrimitiveSerializer<PasskeyAuthenticatorSelectionDto> {
  @override
  final Iterable<Type> types = const [
    PasskeyAuthenticatorSelectionDto,
    _$PasskeyAuthenticatorSelectionDto,
  ];

  @override
  final String wireName = r'PasskeyAuthenticatorSelectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PasskeyAuthenticatorSelectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'residentKey';
    yield serializers.serialize(
      object.residentKey,
      specifiedType: const FullType(
        PasskeyAuthenticatorSelectionDtoResidentKeyEnum,
      ),
    );
    yield r'requireResidentKey';
    yield serializers.serialize(
      object.requireResidentKey,
      specifiedType: const FullType(bool),
    );
    yield r'userVerification';
    yield serializers.serialize(
      object.userVerification,
      specifiedType: const FullType(
        PasskeyAuthenticatorSelectionDtoUserVerificationEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PasskeyAuthenticatorSelectionDto object, {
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
    required PasskeyAuthenticatorSelectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'residentKey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PasskeyAuthenticatorSelectionDtoResidentKeyEnum,
                    ),
                  )
                  as PasskeyAuthenticatorSelectionDtoResidentKeyEnum;
          result.residentKey = valueDes;
          break;
        case r'requireResidentKey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.requireResidentKey = valueDes;
          break;
        case r'userVerification':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PasskeyAuthenticatorSelectionDtoUserVerificationEnum,
                    ),
                  )
                  as PasskeyAuthenticatorSelectionDtoUserVerificationEnum;
          result.userVerification = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PasskeyAuthenticatorSelectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PasskeyAuthenticatorSelectionDtoBuilder();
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

class PasskeyAuthenticatorSelectionDtoResidentKeyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'required')
  static const PasskeyAuthenticatorSelectionDtoResidentKeyEnum required_ =
      _$passkeyAuthenticatorSelectionDtoResidentKeyEnum_required_;

  static Serializer<PasskeyAuthenticatorSelectionDtoResidentKeyEnum>
  get serializer => _$passkeyAuthenticatorSelectionDtoResidentKeyEnumSerializer;

  const PasskeyAuthenticatorSelectionDtoResidentKeyEnum._(String name)
    : super(name);

  static BuiltSet<PasskeyAuthenticatorSelectionDtoResidentKeyEnum> get values =>
      _$passkeyAuthenticatorSelectionDtoResidentKeyEnumValues;
  static PasskeyAuthenticatorSelectionDtoResidentKeyEnum valueOf(String name) =>
      _$passkeyAuthenticatorSelectionDtoResidentKeyEnumValueOf(name);
}

class PasskeyAuthenticatorSelectionDtoUserVerificationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'required')
  static const PasskeyAuthenticatorSelectionDtoUserVerificationEnum required_ =
      _$passkeyAuthenticatorSelectionDtoUserVerificationEnum_required_;

  static Serializer<PasskeyAuthenticatorSelectionDtoUserVerificationEnum>
  get serializer =>
      _$passkeyAuthenticatorSelectionDtoUserVerificationEnumSerializer;

  const PasskeyAuthenticatorSelectionDtoUserVerificationEnum._(String name)
    : super(name);

  static BuiltSet<PasskeyAuthenticatorSelectionDtoUserVerificationEnum>
  get values => _$passkeyAuthenticatorSelectionDtoUserVerificationEnumValues;
  static PasskeyAuthenticatorSelectionDtoUserVerificationEnum valueOf(
    String name,
  ) => _$passkeyAuthenticatorSelectionDtoUserVerificationEnumValueOf(name);
}
