//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'register_device_token_dto.g.dart';

/// RegisterDeviceTokenDto
///
/// Properties:
/// * [token] - FCM device token
/// * [platform] - Device platform
@BuiltValue()
abstract class RegisterDeviceTokenDto
    implements Built<RegisterDeviceTokenDto, RegisterDeviceTokenDtoBuilder> {
  /// FCM device token
  @BuiltValueField(wireName: r'token')
  String get token;

  /// Device platform
  @BuiltValueField(wireName: r'platform')
  RegisterDeviceTokenDtoPlatformEnum get platform;
  // enum platformEnum {  android,  ios,  web,  macos,  windows,  linux,  };

  RegisterDeviceTokenDto._();

  factory RegisterDeviceTokenDto([
    void updates(RegisterDeviceTokenDtoBuilder b),
  ]) = _$RegisterDeviceTokenDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RegisterDeviceTokenDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RegisterDeviceTokenDto> get serializer =>
      _$RegisterDeviceTokenDtoSerializer();
}

class _$RegisterDeviceTokenDtoSerializer
    implements PrimitiveSerializer<RegisterDeviceTokenDto> {
  @override
  final Iterable<Type> types = const [
    RegisterDeviceTokenDto,
    _$RegisterDeviceTokenDto,
  ];

  @override
  final String wireName = r'RegisterDeviceTokenDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RegisterDeviceTokenDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'token';
    yield serializers.serialize(
      object.token,
      specifiedType: const FullType(String),
    );
    yield r'platform';
    yield serializers.serialize(
      object.platform,
      specifiedType: const FullType(RegisterDeviceTokenDtoPlatformEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RegisterDeviceTokenDto object, {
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
    required RegisterDeviceTokenDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'token':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.token = valueDes;
          break;
        case r'platform':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RegisterDeviceTokenDtoPlatformEnum,
                    ),
                  )
                  as RegisterDeviceTokenDtoPlatformEnum;
          result.platform = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RegisterDeviceTokenDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RegisterDeviceTokenDtoBuilder();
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

class RegisterDeviceTokenDtoPlatformEnum extends EnumClass {
  /// Device platform
  @BuiltValueEnumConst(wireName: r'android')
  static const RegisterDeviceTokenDtoPlatformEnum android =
      _$registerDeviceTokenDtoPlatformEnum_android;

  /// Device platform
  @BuiltValueEnumConst(wireName: r'ios')
  static const RegisterDeviceTokenDtoPlatformEnum ios =
      _$registerDeviceTokenDtoPlatformEnum_ios;

  /// Device platform
  @BuiltValueEnumConst(wireName: r'web')
  static const RegisterDeviceTokenDtoPlatformEnum web =
      _$registerDeviceTokenDtoPlatformEnum_web;

  /// Device platform
  @BuiltValueEnumConst(wireName: r'macos')
  static const RegisterDeviceTokenDtoPlatformEnum macos =
      _$registerDeviceTokenDtoPlatformEnum_macos;

  /// Device platform
  @BuiltValueEnumConst(wireName: r'windows')
  static const RegisterDeviceTokenDtoPlatformEnum windows =
      _$registerDeviceTokenDtoPlatformEnum_windows;

  /// Device platform
  @BuiltValueEnumConst(wireName: r'linux')
  static const RegisterDeviceTokenDtoPlatformEnum linux =
      _$registerDeviceTokenDtoPlatformEnum_linux;

  static Serializer<RegisterDeviceTokenDtoPlatformEnum> get serializer =>
      _$registerDeviceTokenDtoPlatformEnumSerializer;

  const RegisterDeviceTokenDtoPlatformEnum._(String name) : super(name);

  static BuiltSet<RegisterDeviceTokenDtoPlatformEnum> get values =>
      _$registerDeviceTokenDtoPlatformEnumValues;
  static RegisterDeviceTokenDtoPlatformEnum valueOf(String name) =>
      _$registerDeviceTokenDtoPlatformEnumValueOf(name);
}
