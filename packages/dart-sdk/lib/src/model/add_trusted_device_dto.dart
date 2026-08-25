//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'add_trusted_device_dto.g.dart';

/// AddTrustedDeviceDto
///
/// Properties:
/// * [deviceFingerprint] - Stable device fingerprint
/// * [deviceName] - Human-readable device name
/// * [deviceType] - Device type (mobile, desktop, …)
/// * [browser] - Browser name/version
/// * [os] - Operating system
/// * [ipAddress] - IP address at registration time
@BuiltValue()
abstract class AddTrustedDeviceDto
    implements Built<AddTrustedDeviceDto, AddTrustedDeviceDtoBuilder> {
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

  AddTrustedDeviceDto._();

  factory AddTrustedDeviceDto([void updates(AddTrustedDeviceDtoBuilder b)]) =
      _$AddTrustedDeviceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AddTrustedDeviceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AddTrustedDeviceDto> get serializer =>
      _$AddTrustedDeviceDtoSerializer();
}

class _$AddTrustedDeviceDtoSerializer
    implements PrimitiveSerializer<AddTrustedDeviceDto> {
  @override
  final Iterable<Type> types = const [
    AddTrustedDeviceDto,
    _$AddTrustedDeviceDto,
  ];

  @override
  final String wireName = r'AddTrustedDeviceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AddTrustedDeviceDto object, {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    AddTrustedDeviceDto object, {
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
    required AddTrustedDeviceDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AddTrustedDeviceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AddTrustedDeviceDtoBuilder();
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
