//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'check_trusted_device_dto.g.dart';

/// CheckTrustedDeviceDto
///
/// Properties:
/// * [fingerprint] - Device fingerprint to look up
@BuiltValue()
abstract class CheckTrustedDeviceDto
    implements Built<CheckTrustedDeviceDto, CheckTrustedDeviceDtoBuilder> {
  /// Device fingerprint to look up
  @BuiltValueField(wireName: r'fingerprint')
  String get fingerprint;

  CheckTrustedDeviceDto._();

  factory CheckTrustedDeviceDto([
    void updates(CheckTrustedDeviceDtoBuilder b),
  ]) = _$CheckTrustedDeviceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CheckTrustedDeviceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CheckTrustedDeviceDto> get serializer =>
      _$CheckTrustedDeviceDtoSerializer();
}

class _$CheckTrustedDeviceDtoSerializer
    implements PrimitiveSerializer<CheckTrustedDeviceDto> {
  @override
  final Iterable<Type> types = const [
    CheckTrustedDeviceDto,
    _$CheckTrustedDeviceDto,
  ];

  @override
  final String wireName = r'CheckTrustedDeviceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CheckTrustedDeviceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'fingerprint';
    yield serializers.serialize(
      object.fingerprint,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CheckTrustedDeviceDto object, {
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
    required CheckTrustedDeviceDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CheckTrustedDeviceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CheckTrustedDeviceDtoBuilder();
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
