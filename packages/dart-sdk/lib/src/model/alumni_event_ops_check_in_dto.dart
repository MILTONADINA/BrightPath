//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_check_in_dto.g.dart';

/// AlumniEventOpsCheckInDto
///
/// Properties:
/// * [intentId] - Logical mutation id (replay returns the committed fact)
/// * [organizationId] - Leaf school (ADR-006)
/// * [eventVersion] - Event version the operator is working
/// * [participantId] - Registration (participant) checked in
/// * [occurredAt] - When the participant was observed (UTC)
@BuiltValue()
abstract class AlumniEventOpsCheckInDto
    implements
        Built<AlumniEventOpsCheckInDto, AlumniEventOpsCheckInDtoBuilder> {
  /// Logical mutation id (replay returns the committed fact)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (ADR-006)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Event version the operator is working
  @BuiltValueField(wireName: r'event_version')
  num get eventVersion;

  /// Registration (participant) checked in
  @BuiltValueField(wireName: r'participant_id')
  String get participantId;

  /// When the participant was observed (UTC)
  @BuiltValueField(wireName: r'occurred_at')
  DateTime get occurredAt;

  AlumniEventOpsCheckInDto._();

  factory AlumniEventOpsCheckInDto([
    void updates(AlumniEventOpsCheckInDtoBuilder b),
  ]) = _$AlumniEventOpsCheckInDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsCheckInDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsCheckInDto> get serializer =>
      _$AlumniEventOpsCheckInDtoSerializer();
}

class _$AlumniEventOpsCheckInDtoSerializer
    implements PrimitiveSerializer<AlumniEventOpsCheckInDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsCheckInDto,
    _$AlumniEventOpsCheckInDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsCheckInDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsCheckInDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'event_version';
    yield serializers.serialize(
      object.eventVersion,
      specifiedType: const FullType(num),
    );
    yield r'participant_id';
    yield serializers.serialize(
      object.participantId,
      specifiedType: const FullType(String),
    );
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventOpsCheckInDto object, {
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
    required AlumniEventOpsCheckInDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'event_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.eventVersion = valueDes;
          break;
        case r'participant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.participantId = valueDes;
          break;
        case r'occurred_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.occurredAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventOpsCheckInDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsCheckInDtoBuilder();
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
