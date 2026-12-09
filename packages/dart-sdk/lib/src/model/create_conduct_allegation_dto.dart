//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_conduct_allegation_dto.g.dart';

/// CreateConductAllegationDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay with it yields one intake
/// * [studentId] - Learner named in the report
/// * [incidentType] - Type of alleged incident
/// * [severity] - Reported severity band
/// * [narrative] - Reporter narrative, stored as reported
/// * [occurredAt] - Instant the event occurred (ISO 8601)
/// * [reportedAt] - Instant the event was reported (ISO 8601)
/// * [schoolTimeZone] - IANA school time zone
/// * [vocabularyVersion] - Vocabulary version in force at intake
/// * [policyVersion] - Conduct policy version in force at intake
/// * [reporterContactPermitted] - Whether the reporter permits contact
/// * [immediateDanger] - Reporter flags immediate danger to a person
/// * [label] - Reporter label; criminal or external labels are refused at intake
@BuiltValue()
abstract class CreateConductAllegationDto
    implements
        Built<CreateConductAllegationDto, CreateConductAllegationDtoBuilder> {
  /// Client-generated intent id; a replay with it yields one intake
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Learner named in the report
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Type of alleged incident
  @BuiltValueField(wireName: r'incident_type')
  String get incidentType;

  /// Reported severity band
  @BuiltValueField(wireName: r'severity')
  String get severity;

  /// Reporter narrative, stored as reported
  @BuiltValueField(wireName: r'narrative')
  String get narrative;

  /// Instant the event occurred (ISO 8601)
  @BuiltValueField(wireName: r'occurred_at')
  String get occurredAt;

  /// Instant the event was reported (ISO 8601)
  @BuiltValueField(wireName: r'reported_at')
  String get reportedAt;

  /// IANA school time zone
  @BuiltValueField(wireName: r'school_time_zone')
  String get schoolTimeZone;

  /// Vocabulary version in force at intake
  @BuiltValueField(wireName: r'vocabulary_version')
  String get vocabularyVersion;

  /// Conduct policy version in force at intake
  @BuiltValueField(wireName: r'policy_version')
  String get policyVersion;

  /// Whether the reporter permits contact
  @BuiltValueField(wireName: r'reporter_contact_permitted')
  bool get reporterContactPermitted;

  /// Reporter flags immediate danger to a person
  @BuiltValueField(wireName: r'immediate_danger')
  bool get immediateDanger;

  /// Reporter label; criminal or external labels are refused at intake
  @BuiltValueField(wireName: r'label')
  String? get label;

  CreateConductAllegationDto._();

  factory CreateConductAllegationDto([
    void updates(CreateConductAllegationDtoBuilder b),
  ]) = _$CreateConductAllegationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateConductAllegationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateConductAllegationDto> get serializer =>
      _$CreateConductAllegationDtoSerializer();
}

class _$CreateConductAllegationDtoSerializer
    implements PrimitiveSerializer<CreateConductAllegationDto> {
  @override
  final Iterable<Type> types = const [
    CreateConductAllegationDto,
    _$CreateConductAllegationDto,
  ];

  @override
  final String wireName = r'CreateConductAllegationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateConductAllegationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'incident_type';
    yield serializers.serialize(
      object.incidentType,
      specifiedType: const FullType(String),
    );
    yield r'severity';
    yield serializers.serialize(
      object.severity,
      specifiedType: const FullType(String),
    );
    yield r'narrative';
    yield serializers.serialize(
      object.narrative,
      specifiedType: const FullType(String),
    );
    yield r'occurred_at';
    yield serializers.serialize(
      object.occurredAt,
      specifiedType: const FullType(String),
    );
    yield r'reported_at';
    yield serializers.serialize(
      object.reportedAt,
      specifiedType: const FullType(String),
    );
    yield r'school_time_zone';
    yield serializers.serialize(
      object.schoolTimeZone,
      specifiedType: const FullType(String),
    );
    yield r'vocabulary_version';
    yield serializers.serialize(
      object.vocabularyVersion,
      specifiedType: const FullType(String),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(String),
    );
    yield r'reporter_contact_permitted';
    yield serializers.serialize(
      object.reporterContactPermitted,
      specifiedType: const FullType(bool),
    );
    yield r'immediate_danger';
    yield serializers.serialize(
      object.immediateDanger,
      specifiedType: const FullType(bool),
    );
    if (object.label != null) {
      yield r'label';
      yield serializers.serialize(
        object.label,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateConductAllegationDto object, {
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
    required CreateConductAllegationDtoBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'incident_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.incidentType = valueDes;
          break;
        case r'severity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.severity = valueDes;
          break;
        case r'narrative':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.narrative = valueDes;
          break;
        case r'occurred_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.occurredAt = valueDes;
          break;
        case r'reported_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reportedAt = valueDes;
          break;
        case r'school_time_zone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolTimeZone = valueDes;
          break;
        case r'vocabulary_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.vocabularyVersion = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.policyVersion = valueDes;
          break;
        case r'reporter_contact_permitted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reporterContactPermitted = valueDes;
          break;
        case r'immediate_danger':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.immediateDanger = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateConductAllegationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateConductAllegationDtoBuilder();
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
