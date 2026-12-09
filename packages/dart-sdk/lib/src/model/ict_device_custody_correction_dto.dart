//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_device_custody_correction_dto.g.dart';

/// IctDeviceCustodyCorrectionDto
///
/// Properties:
/// * [intentId] - Client intent; a replay yields exactly one custody event
/// * [expectedVersion] - Device version the caller read
/// * [toCustodianId] - New staff custodian; null returns the device to store
/// * [reason]
@BuiltValue()
abstract class IctDeviceCustodyCorrectionDto
    implements
        Built<
          IctDeviceCustodyCorrectionDto,
          IctDeviceCustodyCorrectionDtoBuilder
        > {
  /// Client intent; a replay yields exactly one custody event
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Device version the caller read
  @BuiltValueField(wireName: r'expected_version')
  int get expectedVersion;

  /// New staff custodian; null returns the device to store
  @BuiltValueField(wireName: r'to_custodian_id')
  String? get toCustodianId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  IctDeviceCustodyCorrectionDto._();

  factory IctDeviceCustodyCorrectionDto([
    void updates(IctDeviceCustodyCorrectionDtoBuilder b),
  ]) = _$IctDeviceCustodyCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IctDeviceCustodyCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IctDeviceCustodyCorrectionDto> get serializer =>
      _$IctDeviceCustodyCorrectionDtoSerializer();
}

class _$IctDeviceCustodyCorrectionDtoSerializer
    implements PrimitiveSerializer<IctDeviceCustodyCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    IctDeviceCustodyCorrectionDto,
    _$IctDeviceCustodyCorrectionDto,
  ];

  @override
  final String wireName = r'IctDeviceCustodyCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IctDeviceCustodyCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(int),
    );
    yield r'to_custodian_id';
    yield object.toCustodianId == null
        ? null
        : serializers.serialize(
            object.toCustodianId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IctDeviceCustodyCorrectionDto object, {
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
    required IctDeviceCustodyCorrectionDtoBuilder result,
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.expectedVersion = valueDes;
          break;
        case r'to_custodian_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.toCustodianId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IctDeviceCustodyCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IctDeviceCustodyCorrectionDtoBuilder();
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
