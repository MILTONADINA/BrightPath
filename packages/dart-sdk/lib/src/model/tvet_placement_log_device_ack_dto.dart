//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_log_device_ack_dto.g.dart';

/// TvetPlacementLogDeviceAckDto
///
/// Properties:
/// * [deviceId]
/// * [lastAcknowledgedSeq] - Highest sequence the server acknowledged
/// * [acknowledgedEntries]
/// * [lastServerReceivedAt]
@BuiltValue()
abstract class TvetPlacementLogDeviceAckDto
    implements
        Built<
          TvetPlacementLogDeviceAckDto,
          TvetPlacementLogDeviceAckDtoBuilder
        > {
  @BuiltValueField(wireName: r'device_id')
  String get deviceId;

  /// Highest sequence the server acknowledged
  @BuiltValueField(wireName: r'last_acknowledged_seq')
  num get lastAcknowledgedSeq;

  @BuiltValueField(wireName: r'acknowledged_entries')
  num get acknowledgedEntries;

  @BuiltValueField(wireName: r'last_server_received_at')
  DateTime get lastServerReceivedAt;

  TvetPlacementLogDeviceAckDto._();

  factory TvetPlacementLogDeviceAckDto([
    void updates(TvetPlacementLogDeviceAckDtoBuilder b),
  ]) = _$TvetPlacementLogDeviceAckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementLogDeviceAckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementLogDeviceAckDto> get serializer =>
      _$TvetPlacementLogDeviceAckDtoSerializer();
}

class _$TvetPlacementLogDeviceAckDtoSerializer
    implements PrimitiveSerializer<TvetPlacementLogDeviceAckDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementLogDeviceAckDto,
    _$TvetPlacementLogDeviceAckDto,
  ];

  @override
  final String wireName = r'TvetPlacementLogDeviceAckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementLogDeviceAckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'device_id';
    yield serializers.serialize(
      object.deviceId,
      specifiedType: const FullType(String),
    );
    yield r'last_acknowledged_seq';
    yield serializers.serialize(
      object.lastAcknowledgedSeq,
      specifiedType: const FullType(num),
    );
    yield r'acknowledged_entries';
    yield serializers.serialize(
      object.acknowledgedEntries,
      specifiedType: const FullType(num),
    );
    yield r'last_server_received_at';
    yield serializers.serialize(
      object.lastServerReceivedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementLogDeviceAckDto object, {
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
    required TvetPlacementLogDeviceAckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'device_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deviceId = valueDes;
          break;
        case r'last_acknowledged_seq':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.lastAcknowledgedSeq = valueDes;
          break;
        case r'acknowledged_entries':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.acknowledgedEntries = valueDes;
          break;
        case r'last_server_received_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.lastServerReceivedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementLogDeviceAckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementLogDeviceAckDtoBuilder();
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
