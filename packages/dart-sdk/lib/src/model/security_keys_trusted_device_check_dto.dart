//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_keys_trusted_device_check_dto.g.dart';

/// SecurityKeysTrustedDeviceCheckDto
///
/// Properties:
/// * [fingerprint] - Device fingerprint to look up
/// * [deviceIntegrity] - Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability
/// * [rootJailbreak] - Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability
/// * [biometricPresence] - Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability
/// * [distributionChannel] - Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability
/// * [appSignature] - Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability
@BuiltValue()
abstract class SecurityKeysTrustedDeviceCheckDto
    implements
        Built<
          SecurityKeysTrustedDeviceCheckDto,
          SecurityKeysTrustedDeviceCheckDtoBuilder
        > {
  /// Device fingerprint to look up
  @BuiltValueField(wireName: r'fingerprint')
  String get fingerprint;

  /// Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability
  @BuiltValueField(wireName: r'device_integrity')
  String? get deviceIntegrity;

  /// Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability
  @BuiltValueField(wireName: r'root_jailbreak')
  String? get rootJailbreak;

  /// Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability
  @BuiltValueField(wireName: r'biometric_presence')
  String? get biometricPresence;

  /// Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability
  @BuiltValueField(wireName: r'distribution_channel')
  String? get distributionChannel;

  /// Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability
  @BuiltValueField(wireName: r'app_signature')
  String? get appSignature;

  SecurityKeysTrustedDeviceCheckDto._();

  factory SecurityKeysTrustedDeviceCheckDto([
    void updates(SecurityKeysTrustedDeviceCheckDtoBuilder b),
  ]) = _$SecurityKeysTrustedDeviceCheckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityKeysTrustedDeviceCheckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityKeysTrustedDeviceCheckDto> get serializer =>
      _$SecurityKeysTrustedDeviceCheckDtoSerializer();
}

class _$SecurityKeysTrustedDeviceCheckDtoSerializer
    implements PrimitiveSerializer<SecurityKeysTrustedDeviceCheckDto> {
  @override
  final Iterable<Type> types = const [
    SecurityKeysTrustedDeviceCheckDto,
    _$SecurityKeysTrustedDeviceCheckDto,
  ];

  @override
  final String wireName = r'SecurityKeysTrustedDeviceCheckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityKeysTrustedDeviceCheckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'fingerprint';
    yield serializers.serialize(
      object.fingerprint,
      specifiedType: const FullType(String),
    );
    if (object.deviceIntegrity != null) {
      yield r'device_integrity';
      yield serializers.serialize(
        object.deviceIntegrity,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.rootJailbreak != null) {
      yield r'root_jailbreak';
      yield serializers.serialize(
        object.rootJailbreak,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.biometricPresence != null) {
      yield r'biometric_presence';
      yield serializers.serialize(
        object.biometricPresence,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.distributionChannel != null) {
      yield r'distribution_channel';
      yield serializers.serialize(
        object.distributionChannel,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.appSignature != null) {
      yield r'app_signature';
      yield serializers.serialize(
        object.appSignature,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityKeysTrustedDeviceCheckDto object, {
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
    required SecurityKeysTrustedDeviceCheckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'fingerprint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fingerprint = valueDes;
          break;
        case r'device_integrity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.deviceIntegrity = valueDes;
          break;
        case r'root_jailbreak':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.rootJailbreak = valueDes;
          break;
        case r'biometric_presence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.biometricPresence = valueDes;
          break;
        case r'distribution_channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.distributionChannel = valueDes;
          break;
        case r'app_signature':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.appSignature = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityKeysTrustedDeviceCheckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityKeysTrustedDeviceCheckDtoBuilder();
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
