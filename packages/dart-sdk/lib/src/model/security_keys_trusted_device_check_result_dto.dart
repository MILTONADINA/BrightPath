//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_keys_trusted_device_check_result_dto.g.dart';

/// SecurityKeysTrustedDeviceCheckResultDto
///
/// Properties:
/// * [isTrusted] - True only when a trusted_devices row exists; never from a client claim
@BuiltValue()
abstract class SecurityKeysTrustedDeviceCheckResultDto
    implements
        Built<
          SecurityKeysTrustedDeviceCheckResultDto,
          SecurityKeysTrustedDeviceCheckResultDtoBuilder
        > {
  /// True only when a trusted_devices row exists; never from a client claim
  @BuiltValueField(wireName: r'isTrusted')
  bool get isTrusted;

  SecurityKeysTrustedDeviceCheckResultDto._();

  factory SecurityKeysTrustedDeviceCheckResultDto([
    void updates(SecurityKeysTrustedDeviceCheckResultDtoBuilder b),
  ]) = _$SecurityKeysTrustedDeviceCheckResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityKeysTrustedDeviceCheckResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityKeysTrustedDeviceCheckResultDto> get serializer =>
      _$SecurityKeysTrustedDeviceCheckResultDtoSerializer();
}

class _$SecurityKeysTrustedDeviceCheckResultDtoSerializer
    implements PrimitiveSerializer<SecurityKeysTrustedDeviceCheckResultDto> {
  @override
  final Iterable<Type> types = const [
    SecurityKeysTrustedDeviceCheckResultDto,
    _$SecurityKeysTrustedDeviceCheckResultDto,
  ];

  @override
  final String wireName = r'SecurityKeysTrustedDeviceCheckResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityKeysTrustedDeviceCheckResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'isTrusted';
    yield serializers.serialize(
      object.isTrusted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityKeysTrustedDeviceCheckResultDto object, {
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
    required SecurityKeysTrustedDeviceCheckResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'isTrusted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isTrusted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityKeysTrustedDeviceCheckResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityKeysTrustedDeviceCheckResultDtoBuilder();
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
