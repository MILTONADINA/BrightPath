//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_keys_trusted_device_dto.g.dart';

/// SecurityKeysTrustedDeviceDto
///
/// Properties:
/// * [id]
/// * [userId]
/// * [deviceFingerprint]
/// * [deviceName]
/// * [deviceType]
/// * [browser]
/// * [os]
/// * [ipAddress]
/// * [lastUsedAt]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class SecurityKeysTrustedDeviceDto
    implements
        Built<
          SecurityKeysTrustedDeviceDto,
          SecurityKeysTrustedDeviceDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'user_id')
  String get userId;

  @BuiltValueField(wireName: r'device_fingerprint')
  String get deviceFingerprint;

  @BuiltValueField(wireName: r'device_name')
  String? get deviceName;

  @BuiltValueField(wireName: r'device_type')
  String? get deviceType;

  @BuiltValueField(wireName: r'browser')
  String? get browser;

  @BuiltValueField(wireName: r'os')
  String? get os;

  @BuiltValueField(wireName: r'ip_address')
  String? get ipAddress;

  @BuiltValueField(wireName: r'last_used_at')
  DateTime? get lastUsedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime? get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime? get updatedAt;

  SecurityKeysTrustedDeviceDto._();

  factory SecurityKeysTrustedDeviceDto([
    void updates(SecurityKeysTrustedDeviceDtoBuilder b),
  ]) = _$SecurityKeysTrustedDeviceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityKeysTrustedDeviceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityKeysTrustedDeviceDto> get serializer =>
      _$SecurityKeysTrustedDeviceDtoSerializer();
}

class _$SecurityKeysTrustedDeviceDtoSerializer
    implements PrimitiveSerializer<SecurityKeysTrustedDeviceDto> {
  @override
  final Iterable<Type> types = const [
    SecurityKeysTrustedDeviceDto,
    _$SecurityKeysTrustedDeviceDto,
  ];

  @override
  final String wireName = r'SecurityKeysTrustedDeviceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityKeysTrustedDeviceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'user_id';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'device_fingerprint';
    yield serializers.serialize(
      object.deviceFingerprint,
      specifiedType: const FullType(String),
    );
    yield r'device_name';
    yield object.deviceName == null
        ? null
        : serializers.serialize(
            object.deviceName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'device_type';
    yield object.deviceType == null
        ? null
        : serializers.serialize(
            object.deviceType,
            specifiedType: const FullType.nullable(String),
          );
    yield r'browser';
    yield object.browser == null
        ? null
        : serializers.serialize(
            object.browser,
            specifiedType: const FullType.nullable(String),
          );
    yield r'os';
    yield object.os == null
        ? null
        : serializers.serialize(
            object.os,
            specifiedType: const FullType.nullable(String),
          );
    yield r'ip_address';
    yield object.ipAddress == null
        ? null
        : serializers.serialize(
            object.ipAddress,
            specifiedType: const FullType.nullable(String),
          );
    yield r'last_used_at';
    yield object.lastUsedAt == null
        ? null
        : serializers.serialize(
            object.lastUsedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield object.createdAt == null
        ? null
        : serializers.serialize(
            object.createdAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'updated_at';
    yield object.updatedAt == null
        ? null
        : serializers.serialize(
            object.updatedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityKeysTrustedDeviceDto object, {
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
    required SecurityKeysTrustedDeviceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.userId = valueDes;
          break;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.deviceName = valueDes;
          break;
        case r'device_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.deviceType = valueDes;
          break;
        case r'browser':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.browser = valueDes;
          break;
        case r'os':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.os = valueDes;
          break;
        case r'ip_address':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.ipAddress = valueDes;
          break;
        case r'last_used_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.lastUsedAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityKeysTrustedDeviceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityKeysTrustedDeviceDtoBuilder();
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
