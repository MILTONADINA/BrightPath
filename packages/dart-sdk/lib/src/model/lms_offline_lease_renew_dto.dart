//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_lease_renew_dto.g.dart';

/// LmsOfflineLeaseRenewDto
///
/// Properties:
/// * [intentId]
/// * [deviceId] - Registered device id (opaque)
@BuiltValue()
abstract class LmsOfflineLeaseRenewDto
    implements Built<LmsOfflineLeaseRenewDto, LmsOfflineLeaseRenewDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Registered device id (opaque)
  @BuiltValueField(wireName: r'device_id')
  String get deviceId;

  LmsOfflineLeaseRenewDto._();

  factory LmsOfflineLeaseRenewDto([
    void updates(LmsOfflineLeaseRenewDtoBuilder b),
  ]) = _$LmsOfflineLeaseRenewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflineLeaseRenewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflineLeaseRenewDto> get serializer =>
      _$LmsOfflineLeaseRenewDtoSerializer();
}

class _$LmsOfflineLeaseRenewDtoSerializer
    implements PrimitiveSerializer<LmsOfflineLeaseRenewDto> {
  @override
  final Iterable<Type> types = const [
    LmsOfflineLeaseRenewDto,
    _$LmsOfflineLeaseRenewDto,
  ];

  @override
  final String wireName = r'LmsOfflineLeaseRenewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflineLeaseRenewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'device_id';
    yield serializers.serialize(
      object.deviceId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflineLeaseRenewDto object, {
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
    required LmsOfflineLeaseRenewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'device_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflineLeaseRenewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflineLeaseRenewDtoBuilder();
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
