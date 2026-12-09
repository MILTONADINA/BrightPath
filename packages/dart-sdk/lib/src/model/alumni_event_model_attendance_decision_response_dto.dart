//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_model_attendance_decision_response_dto.g.dart';

/// AlumniEventModelAttendanceDecisionResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [eventId]
/// * [eventVersion]
/// * [reservationId]
/// * [guestId]
/// * [participantKey]
/// * [decision]
/// * [reason]
/// * [evidenceCheckInId]
/// * [version]
/// * [decidedBy]
/// * [decidedAt]
/// * [intentId]
/// * [requestDigest]
/// * [createdAt]
@BuiltValue()
abstract class AlumniEventModelAttendanceDecisionResponseDto
    implements
        Built<
          AlumniEventModelAttendanceDecisionResponseDto,
          AlumniEventModelAttendanceDecisionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'event_id')
  String get eventId;

  @BuiltValueField(wireName: r'event_version')
  num get eventVersion;

  @BuiltValueField(wireName: r'reservation_id')
  String get reservationId;

  @BuiltValueField(wireName: r'guest_id')
  String? get guestId;

  @BuiltValueField(wireName: r'participant_key')
  String get participantKey;

  @BuiltValueField(wireName: r'decision')
  AlumniEventModelAttendanceDecisionResponseDtoDecisionEnum get decision;
  // enum decisionEnum {  ATTENDED,  NO_SHOW,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence_check_in_id')
  String? get evidenceCheckInId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'decided_by')
  String? get decidedBy;

  @BuiltValueField(wireName: r'decided_at')
  DateTime get decidedAt;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'request_digest')
  String get requestDigest;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AlumniEventModelAttendanceDecisionResponseDto._();

  factory AlumniEventModelAttendanceDecisionResponseDto([
    void updates(AlumniEventModelAttendanceDecisionResponseDtoBuilder b),
  ]) = _$AlumniEventModelAttendanceDecisionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniEventModelAttendanceDecisionResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventModelAttendanceDecisionResponseDto>
  get serializer => _$AlumniEventModelAttendanceDecisionResponseDtoSerializer();
}

class _$AlumniEventModelAttendanceDecisionResponseDtoSerializer
    implements
        PrimitiveSerializer<AlumniEventModelAttendanceDecisionResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventModelAttendanceDecisionResponseDto,
    _$AlumniEventModelAttendanceDecisionResponseDto,
  ];

  @override
  final String wireName = r'AlumniEventModelAttendanceDecisionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventModelAttendanceDecisionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'event_id';
    yield serializers.serialize(
      object.eventId,
      specifiedType: const FullType(String),
    );
    yield r'event_version';
    yield serializers.serialize(
      object.eventVersion,
      specifiedType: const FullType(num),
    );
    yield r'reservation_id';
    yield serializers.serialize(
      object.reservationId,
      specifiedType: const FullType(String),
    );
    yield r'guest_id';
    yield object.guestId == null
        ? null
        : serializers.serialize(
            object.guestId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'participant_key';
    yield serializers.serialize(
      object.participantKey,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(
        AlumniEventModelAttendanceDecisionResponseDtoDecisionEnum,
      ),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidence_check_in_id';
    yield object.evidenceCheckInId == null
        ? null
        : serializers.serialize(
            object.evidenceCheckInId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'decided_by';
    yield object.decidedBy == null
        ? null
        : serializers.serialize(
            object.decidedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'decided_at';
    yield serializers.serialize(
      object.decidedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'request_digest';
    yield serializers.serialize(
      object.requestDigest,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventModelAttendanceDecisionResponseDto object, {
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
    required AlumniEventModelAttendanceDecisionResponseDtoBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'event_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eventId = valueDes;
          break;
        case r'event_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.eventVersion = valueDes;
          break;
        case r'reservation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reservationId = valueDes;
          break;
        case r'guest_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.guestId = valueDes;
          break;
        case r'participant_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.participantKey = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniEventModelAttendanceDecisionResponseDtoDecisionEnum,
                    ),
                  )
                  as AlumniEventModelAttendanceDecisionResponseDtoDecisionEnum;
          result.decision = valueDes;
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
        case r'evidence_check_in_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.evidenceCheckInId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'decided_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decidedBy = valueDes;
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.decidedAt = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'request_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestDigest = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventModelAttendanceDecisionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventModelAttendanceDecisionResponseDtoBuilder();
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

class AlumniEventModelAttendanceDecisionResponseDtoDecisionEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ATTENDED')
  static const AlumniEventModelAttendanceDecisionResponseDtoDecisionEnum
  ATTENDED =
      _$alumniEventModelAttendanceDecisionResponseDtoDecisionEnum_ATTENDED;
  @BuiltValueEnumConst(wireName: r'NO_SHOW')
  static const AlumniEventModelAttendanceDecisionResponseDtoDecisionEnum
  NO_SHOW = _$alumniEventModelAttendanceDecisionResponseDtoDecisionEnum_NO_SHOW;

  static Serializer<AlumniEventModelAttendanceDecisionResponseDtoDecisionEnum>
  get serializer =>
      _$alumniEventModelAttendanceDecisionResponseDtoDecisionEnumSerializer;

  const AlumniEventModelAttendanceDecisionResponseDtoDecisionEnum._(String name)
    : super(name);

  static BuiltSet<AlumniEventModelAttendanceDecisionResponseDtoDecisionEnum>
  get values =>
      _$alumniEventModelAttendanceDecisionResponseDtoDecisionEnumValues;
  static AlumniEventModelAttendanceDecisionResponseDtoDecisionEnum valueOf(
    String name,
  ) => _$alumniEventModelAttendanceDecisionResponseDtoDecisionEnumValueOf(name);
}
