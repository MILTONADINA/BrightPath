//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'passkey_authentication_result_dto.g.dart';

/// PasskeyAuthenticationResultDto
///
/// Properties:
/// * [assertionVerified]
/// * [exchangeTokenHash]
/// * [exchangeType]
@BuiltValue()
abstract class PasskeyAuthenticationResultDto
    implements
        Built<
          PasskeyAuthenticationResultDto,
          PasskeyAuthenticationResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'assertionVerified')
  bool get assertionVerified;

  @BuiltValueField(wireName: r'exchangeTokenHash')
  String get exchangeTokenHash;

  @BuiltValueField(wireName: r'exchangeType')
  PasskeyAuthenticationResultDtoExchangeTypeEnum get exchangeType;
  // enum exchangeTypeEnum {  magiclink,  };

  PasskeyAuthenticationResultDto._();

  factory PasskeyAuthenticationResultDto([
    void updates(PasskeyAuthenticationResultDtoBuilder b),
  ]) = _$PasskeyAuthenticationResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PasskeyAuthenticationResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PasskeyAuthenticationResultDto> get serializer =>
      _$PasskeyAuthenticationResultDtoSerializer();
}

class _$PasskeyAuthenticationResultDtoSerializer
    implements PrimitiveSerializer<PasskeyAuthenticationResultDto> {
  @override
  final Iterable<Type> types = const [
    PasskeyAuthenticationResultDto,
    _$PasskeyAuthenticationResultDto,
  ];

  @override
  final String wireName = r'PasskeyAuthenticationResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PasskeyAuthenticationResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assertionVerified';
    yield serializers.serialize(
      object.assertionVerified,
      specifiedType: const FullType(bool),
    );
    yield r'exchangeTokenHash';
    yield serializers.serialize(
      object.exchangeTokenHash,
      specifiedType: const FullType(String),
    );
    yield r'exchangeType';
    yield serializers.serialize(
      object.exchangeType,
      specifiedType: const FullType(
        PasskeyAuthenticationResultDtoExchangeTypeEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PasskeyAuthenticationResultDto object, {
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
    required PasskeyAuthenticationResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assertionVerified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.assertionVerified = valueDes;
          break;
        case r'exchangeTokenHash':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exchangeTokenHash = valueDes;
          break;
        case r'exchangeType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PasskeyAuthenticationResultDtoExchangeTypeEnum,
                    ),
                  )
                  as PasskeyAuthenticationResultDtoExchangeTypeEnum;
          result.exchangeType = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PasskeyAuthenticationResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PasskeyAuthenticationResultDtoBuilder();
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

class PasskeyAuthenticationResultDtoExchangeTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'magiclink')
  static const PasskeyAuthenticationResultDtoExchangeTypeEnum magiclink =
      _$passkeyAuthenticationResultDtoExchangeTypeEnum_magiclink;

  static Serializer<PasskeyAuthenticationResultDtoExchangeTypeEnum>
  get serializer => _$passkeyAuthenticationResultDtoExchangeTypeEnumSerializer;

  const PasskeyAuthenticationResultDtoExchangeTypeEnum._(String name)
    : super(name);

  static BuiltSet<PasskeyAuthenticationResultDtoExchangeTypeEnum> get values =>
      _$passkeyAuthenticationResultDtoExchangeTypeEnumValues;
  static PasskeyAuthenticationResultDtoExchangeTypeEnum valueOf(String name) =>
      _$passkeyAuthenticationResultDtoExchangeTypeEnumValueOf(name);
}
