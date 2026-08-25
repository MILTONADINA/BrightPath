//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'disciplinary_create_incident_dto.g.dart';

/// DisciplinaryCreateIncidentDto
///
/// Properties:
/// * [studentId] - Student ID involved
/// * [incidentType] - Type of incident
/// * [description] - Incident description
/// * [severity] - Severity level
/// * [incidentDate] - Date of the incident
/// * [status] - Incident status
/// * [location] - Location of incident
/// * [witnesses] - Witnesses
@BuiltValue()
abstract class DisciplinaryCreateIncidentDto
    implements
        Built<
          DisciplinaryCreateIncidentDto,
          DisciplinaryCreateIncidentDtoBuilder
        > {
  /// Student ID involved
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Type of incident
  @BuiltValueField(wireName: r'incident_type')
  String get incidentType;

  /// Incident description
  @BuiltValueField(wireName: r'description')
  String get description;

  /// Severity level
  @BuiltValueField(wireName: r'severity')
  String get severity;

  /// Date of the incident
  @BuiltValueField(wireName: r'incident_date')
  String get incidentDate;

  /// Incident status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Location of incident
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Witnesses
  @BuiltValueField(wireName: r'witnesses')
  String? get witnesses;

  DisciplinaryCreateIncidentDto._();

  factory DisciplinaryCreateIncidentDto([
    void updates(DisciplinaryCreateIncidentDtoBuilder b),
  ]) = _$DisciplinaryCreateIncidentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DisciplinaryCreateIncidentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DisciplinaryCreateIncidentDto> get serializer =>
      _$DisciplinaryCreateIncidentDtoSerializer();
}

class _$DisciplinaryCreateIncidentDtoSerializer
    implements PrimitiveSerializer<DisciplinaryCreateIncidentDto> {
  @override
  final Iterable<Type> types = const [
    DisciplinaryCreateIncidentDto,
    _$DisciplinaryCreateIncidentDto,
  ];

  @override
  final String wireName = r'DisciplinaryCreateIncidentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DisciplinaryCreateIncidentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    yield r'severity';
    yield serializers.serialize(
      object.severity,
      specifiedType: const FullType(String),
    );
    yield r'incident_date';
    yield serializers.serialize(
      object.incidentDate,
      specifiedType: const FullType(String),
    );
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    if (object.witnesses != null) {
      yield r'witnesses';
      yield serializers.serialize(
        object.witnesses,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    DisciplinaryCreateIncidentDto object, {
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
    required DisciplinaryCreateIncidentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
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
        case r'incident_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.incidentDate = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
          break;
        case r'witnesses':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.witnesses = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DisciplinaryCreateIncidentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DisciplinaryCreateIncidentDtoBuilder();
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
