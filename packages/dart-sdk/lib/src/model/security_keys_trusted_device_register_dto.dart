//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_keys_trusted_device_register_dto.g.dart';

/// SecurityKeysTrustedDeviceRegisterDto
///
/// Properties:
/// * [deviceFingerprint] - Stable device fingerprint
/// * [deviceName] - Human-readable device name
/// * [deviceType] - Device type (mobile, desktop, …)
/// * [browser] - Browser name/version
/// * [os] - Operating system
/// * [ipAddress] - IP address at registration time
/// * [deviceIntegrity] - Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability
/// * [rootJailbreak] - Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability
/// * [biometricPresence] - Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability
/// * [distributionChannel] - Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability
/// * [appSignature] - Client assertion recorded as telemetry only; it never grants authority, telemetry permission or availability
@BuiltValue()
abstract class SecurityKeysTrustedDeviceRegisterDto
    implements
        Built<
          SecurityKeysTrustedDeviceRegisterDto,
          SecurityKeysTrustedDeviceRegisterDtoBuilder
        > {
  /// Stable device fingerprint
  @BuiltValueField(wireName: r'device_fingerprint')
  String get deviceFingerprint;

  /// Human-readable device name
  @BuiltValueField(wireName: r'device_name')
  String? get deviceName;

  /// Device type (mobile, desktop, …)
  @BuiltValueField(wireName: r'device_type')
  String? get deviceType;

  /// Browser name/version
  @BuiltValueField(wireName: r'browser')
  String? get browser;

  /// Operating system
  @BuiltValueField(wireName: r'os')
  String? get os;

  /// IP address at registration time
  @BuiltValueField(wireName: r'ip_address')
  String? get ipAddress;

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

  SecurityKeysTrustedDeviceRegisterDto._();

  factory SecurityKeysTrustedDeviceRegisterDto([
    void updates(SecurityKeysTrustedDeviceRegisterDtoBuilder b),
  ]) = _$SecurityKeysTrustedDeviceRegisterDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityKeysTrustedDeviceRegisterDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityKeysTrustedDeviceRegisterDto> get serializer =>
      _$SecurityKeysTrustedDeviceRegisterDtoSerializer();
}

class _$SecurityKeysTrustedDeviceRegisterDtoSerializer
    implements PrimitiveSerializer<SecurityKeysTrustedDeviceRegisterDto> {
  @override
  final Iterable<Type> types = const [
    SecurityKeysTrustedDeviceRegisterDto,
    _$SecurityKeysTrustedDeviceRegisterDto,
  ];

  @override
  final String wireName = r'SecurityKeysTrustedDeviceRegisterDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityKeysTrustedDeviceRegisterDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'device_fingerprint';
    yield serializers.serialize(
      object.deviceFingerprint,
      specifiedType: const FullType(String),
    );
    if (object.deviceName != null) {
      yield r'device_name';
      yield serializers.serialize(
        object.deviceName,
        specifiedType: const FullType(String),
      );
    }
    if (object.deviceType != null) {
      yield r'device_type';
      yield serializers.serialize(
        object.deviceType,
        specifiedType: const FullType(String),
      );
    }
    if (object.browser != null) {
      yield r'browser';
      yield serializers.serialize(
        object.browser,
        specifiedType: const FullType(String),
      );
    }
    if (object.os != null) {
      yield r'os';
      yield serializers.serialize(
        object.os,
        specifiedType: const FullType(String),
      );
    }
    if (object.ipAddress != null) {
      yield r'ip_address';
      yield serializers.serialize(
        object.ipAddress,
        specifiedType: const FullType(String),
      );
    }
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
    SecurityKeysTrustedDeviceRegisterDto object, {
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
    required SecurityKeysTrustedDeviceRegisterDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'device_fingerprint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceFingerprint = valueDes;
          break;
        case r'device_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceName = valueDes;
          break;
        case r'device_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceType = valueDes;
          break;
        case r'browser':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.browser = valueDes;
          break;
        case r'os':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.os = valueDes;
          break;
        case r'ip_address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ipAddress = valueDes;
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
  SecurityKeysTrustedDeviceRegisterDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityKeysTrustedDeviceRegisterDtoBuilder();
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
