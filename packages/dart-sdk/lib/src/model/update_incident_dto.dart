//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_incident_dto.g.dart';

/// UpdateIncidentDto
///
/// Properties:
/// * [incidentType] - Type of incident
/// * [description] - Incident description
/// * [severity] - Severity level
/// * [status] - Incident status
/// * [location] - Location of incident
/// * [incidentDate] - Date the incident occurred
/// * [witnesses] - Witnesses to the incident
/// * [parentNotified] - Whether the parent/guardian was notified
/// * [notificationDate] - When the parent/guardian was notified
/// * [resolutionDate] - When the incident was resolved
/// * [resolutionNotes] - How the incident was resolved
@BuiltValue()
abstract class UpdateIncidentDto
    implements Built<UpdateIncidentDto, UpdateIncidentDtoBuilder> {
  /// Type of incident
  @BuiltValueField(wireName: r'incident_type')
  String? get incidentType;

  /// Incident description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Severity level
  @BuiltValueField(wireName: r'severity')
  String? get severity;

  /// Incident status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Location of incident
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Date the incident occurred
  @BuiltValueField(wireName: r'incident_date')
  String? get incidentDate;

  /// Witnesses to the incident
  @BuiltValueField(wireName: r'witnesses')
  String? get witnesses;

  /// Whether the parent/guardian was notified
  @BuiltValueField(wireName: r'parent_notified')
  bool? get parentNotified;

  /// When the parent/guardian was notified
  @BuiltValueField(wireName: r'notification_date')
  String? get notificationDate;

  /// When the incident was resolved
  @BuiltValueField(wireName: r'resolution_date')
  String? get resolutionDate;

  /// How the incident was resolved
  @BuiltValueField(wireName: r'resolution_notes')
  String? get resolutionNotes;

  UpdateIncidentDto._();

  factory UpdateIncidentDto([void updates(UpdateIncidentDtoBuilder b)]) =
      _$UpdateIncidentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateIncidentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateIncidentDto> get serializer =>
      _$UpdateIncidentDtoSerializer();
}

class _$UpdateIncidentDtoSerializer
    implements PrimitiveSerializer<UpdateIncidentDto> {
  @override
  final Iterable<Type> types = const [UpdateIncidentDto, _$UpdateIncidentDto];

  @override
  final String wireName = r'UpdateIncidentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateIncidentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.incidentType != null) {
      yield r'incident_type';
      yield serializers.serialize(
        object.incidentType,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.severity != null) {
      yield r'severity';
      yield serializers.serialize(
        object.severity,
        specifiedType: const FullType(String),
      );
    }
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
    if (object.incidentDate != null) {
      yield r'incident_date';
      yield serializers.serialize(
        object.incidentDate,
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
    if (object.parentNotified != null) {
      yield r'parent_notified';
      yield serializers.serialize(
        object.parentNotified,
        specifiedType: const FullType(bool),
      );
    }
    if (object.notificationDate != null) {
      yield r'notification_date';
      yield serializers.serialize(
        object.notificationDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.resolutionDate != null) {
      yield r'resolution_date';
      yield serializers.serialize(
        object.resolutionDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.resolutionNotes != null) {
      yield r'resolution_notes';
      yield serializers.serialize(
        object.resolutionNotes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateIncidentDto object, {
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
    required UpdateIncidentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'incident_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.incidentDate = valueDes;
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
        case r'parent_notified':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.parentNotified = valueDes;
          break;
        case r'notification_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notificationDate = valueDes;
          break;
        case r'resolution_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resolutionDate = valueDes;
          break;
        case r'resolution_notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resolutionNotes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateIncidentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateIncidentDtoBuilder();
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
