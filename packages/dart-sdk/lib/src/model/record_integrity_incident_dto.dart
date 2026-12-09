//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_integrity_incident_dto.g.dart';

/// RecordIntegrityIncidentDto
///
/// Properties:
/// * [timetableId]
/// * [registrationId]
/// * [incidentKind] - Substitution kinds are recorded as denied, never applied
/// * [reason] - Reason for the record
/// * [evidenceRef] - Reference to restricted evidence held by custody; no content
/// * [intentId] - Client idempotency key
@BuiltValue()
abstract class RecordIntegrityIncidentDto
    implements
        Built<RecordIntegrityIncidentDto, RecordIntegrityIncidentDtoBuilder> {
  @BuiltValueField(wireName: r'timetable_id')
  String get timetableId;

  @BuiltValueField(wireName: r'registration_id')
  String get registrationId;

  /// Substitution kinds are recorded as denied, never applied
  @BuiltValueField(wireName: r'incident_kind')
  RecordIntegrityIncidentDtoIncidentKindEnum get incidentKind;
  // enum incidentKindEnum {  suspicion,  seat_substitution,  learner_substitution,  exam_version_substitution,  };

  /// Reason for the record
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Reference to restricted evidence held by custody; no content
  @BuiltValueField(wireName: r'evidence_ref')
  String? get evidenceRef;

  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  RecordIntegrityIncidentDto._();

  factory RecordIntegrityIncidentDto([
    void updates(RecordIntegrityIncidentDtoBuilder b),
  ]) = _$RecordIntegrityIncidentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordIntegrityIncidentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordIntegrityIncidentDto> get serializer =>
      _$RecordIntegrityIncidentDtoSerializer();
}

class _$RecordIntegrityIncidentDtoSerializer
    implements PrimitiveSerializer<RecordIntegrityIncidentDto> {
  @override
  final Iterable<Type> types = const [
    RecordIntegrityIncidentDto,
    _$RecordIntegrityIncidentDto,
  ];

  @override
  final String wireName = r'RecordIntegrityIncidentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordIntegrityIncidentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'timetable_id';
    yield serializers.serialize(
      object.timetableId,
      specifiedType: const FullType(String),
    );
    yield r'registration_id';
    yield serializers.serialize(
      object.registrationId,
      specifiedType: const FullType(String),
    );
    yield r'incident_kind';
    yield serializers.serialize(
      object.incidentKind,
      specifiedType: const FullType(RecordIntegrityIncidentDtoIncidentKindEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.evidenceRef != null) {
      yield r'evidence_ref';
      yield serializers.serialize(
        object.evidenceRef,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordIntegrityIncidentDto object, {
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
    required RecordIntegrityIncidentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'timetable_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timetableId = valueDes;
          break;
        case r'registration_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registrationId = valueDes;
          break;
        case r'incident_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordIntegrityIncidentDtoIncidentKindEnum,
                    ),
                  )
                  as RecordIntegrityIncidentDtoIncidentKindEnum;
          result.incidentKind = valueDes;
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
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordIntegrityIncidentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordIntegrityIncidentDtoBuilder();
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

class RecordIntegrityIncidentDtoIncidentKindEnum extends EnumClass {
  /// Substitution kinds are recorded as denied, never applied
  @BuiltValueEnumConst(wireName: r'suspicion')
  static const RecordIntegrityIncidentDtoIncidentKindEnum suspicion =
      _$recordIntegrityIncidentDtoIncidentKindEnum_suspicion;

  /// Substitution kinds are recorded as denied, never applied
  @BuiltValueEnumConst(wireName: r'seat_substitution')
  static const RecordIntegrityIncidentDtoIncidentKindEnum seatSubstitution =
      _$recordIntegrityIncidentDtoIncidentKindEnum_seatSubstitution;

  /// Substitution kinds are recorded as denied, never applied
  @BuiltValueEnumConst(wireName: r'learner_substitution')
  static const RecordIntegrityIncidentDtoIncidentKindEnum learnerSubstitution =
      _$recordIntegrityIncidentDtoIncidentKindEnum_learnerSubstitution;

  /// Substitution kinds are recorded as denied, never applied
  @BuiltValueEnumConst(wireName: r'exam_version_substitution')
  static const RecordIntegrityIncidentDtoIncidentKindEnum
  examVersionSubstitution =
      _$recordIntegrityIncidentDtoIncidentKindEnum_examVersionSubstitution;

  static Serializer<RecordIntegrityIncidentDtoIncidentKindEnum>
  get serializer => _$recordIntegrityIncidentDtoIncidentKindEnumSerializer;

  const RecordIntegrityIncidentDtoIncidentKindEnum._(String name) : super(name);

  static BuiltSet<RecordIntegrityIncidentDtoIncidentKindEnum> get values =>
      _$recordIntegrityIncidentDtoIncidentKindEnumValues;
  static RecordIntegrityIncidentDtoIncidentKindEnum valueOf(String name) =>
      _$recordIntegrityIncidentDtoIncidentKindEnumValueOf(name);
}
