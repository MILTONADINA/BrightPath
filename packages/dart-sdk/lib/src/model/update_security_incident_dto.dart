//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_security_incident_dto.g.dart';

/// UpdateSecurityIncidentDto
///
/// Properties:
/// * [title] - Incident title
/// * [description] - Incident description
/// * [incidentType] - Incident type/category
/// * [severity] - Severity
/// * [location] - Location of the incident
/// * [status] - Status
/// * [actionTaken] - Action taken to address the incident
/// * [resolution] - Resolution summary
@BuiltValue()
abstract class UpdateSecurityIncidentDto
    implements
        Built<UpdateSecurityIncidentDto, UpdateSecurityIncidentDtoBuilder> {
  /// Incident title
  @BuiltValueField(wireName: r'title')
  String? get title;

  /// Incident description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Incident type/category
  @BuiltValueField(wireName: r'incident_type')
  String? get incidentType;

  /// Severity
  @BuiltValueField(wireName: r'severity')
  UpdateSecurityIncidentDtoSeverityEnum? get severity;
  // enum severityEnum {  low,  medium,  high,  critical,  };

  /// Location of the incident
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Status
  @BuiltValueField(wireName: r'status')
  UpdateSecurityIncidentDtoStatusEnum? get status;
  // enum statusEnum {  open,  reported,  investigating,  resolved,  closed,  };

  /// Action taken to address the incident
  @BuiltValueField(wireName: r'action_taken')
  String? get actionTaken;

  /// Resolution summary
  @BuiltValueField(wireName: r'resolution')
  String? get resolution;

  UpdateSecurityIncidentDto._();

  factory UpdateSecurityIncidentDto([
    void updates(UpdateSecurityIncidentDtoBuilder b),
  ]) = _$UpdateSecurityIncidentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateSecurityIncidentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateSecurityIncidentDto> get serializer =>
      _$UpdateSecurityIncidentDtoSerializer();
}

class _$UpdateSecurityIncidentDtoSerializer
    implements PrimitiveSerializer<UpdateSecurityIncidentDto> {
  @override
  final Iterable<Type> types = const [
    UpdateSecurityIncidentDto,
    _$UpdateSecurityIncidentDto,
  ];

  @override
  final String wireName = r'UpdateSecurityIncidentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateSecurityIncidentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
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
    if (object.incidentType != null) {
      yield r'incident_type';
      yield serializers.serialize(
        object.incidentType,
        specifiedType: const FullType(String),
      );
    }
    if (object.severity != null) {
      yield r'severity';
      yield serializers.serialize(
        object.severity,
        specifiedType: const FullType(UpdateSecurityIncidentDtoSeverityEnum),
      );
    }
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpdateSecurityIncidentDtoStatusEnum),
      );
    }
    if (object.actionTaken != null) {
      yield r'action_taken';
      yield serializers.serialize(
        object.actionTaken,
        specifiedType: const FullType(String),
      );
    }
    if (object.resolution != null) {
      yield r'resolution';
      yield serializers.serialize(
        object.resolution,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateSecurityIncidentDto object, {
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
    required UpdateSecurityIncidentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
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
                    specifiedType: const FullType(
                      UpdateSecurityIncidentDtoSeverityEnum,
                    ),
                  )
                  as UpdateSecurityIncidentDtoSeverityEnum;
          result.severity = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateSecurityIncidentDtoStatusEnum,
                    ),
                  )
                  as UpdateSecurityIncidentDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'action_taken':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actionTaken = valueDes;
          break;
        case r'resolution':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resolution = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateSecurityIncidentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateSecurityIncidentDtoBuilder();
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

class UpdateSecurityIncidentDtoSeverityEnum extends EnumClass {
  /// Severity
  @BuiltValueEnumConst(wireName: r'low')
  static const UpdateSecurityIncidentDtoSeverityEnum low =
      _$updateSecurityIncidentDtoSeverityEnum_low;

  /// Severity
  @BuiltValueEnumConst(wireName: r'medium')
  static const UpdateSecurityIncidentDtoSeverityEnum medium =
      _$updateSecurityIncidentDtoSeverityEnum_medium;

  /// Severity
  @BuiltValueEnumConst(wireName: r'high')
  static const UpdateSecurityIncidentDtoSeverityEnum high =
      _$updateSecurityIncidentDtoSeverityEnum_high;

  /// Severity
  @BuiltValueEnumConst(wireName: r'critical')
  static const UpdateSecurityIncidentDtoSeverityEnum critical =
      _$updateSecurityIncidentDtoSeverityEnum_critical;

  static Serializer<UpdateSecurityIncidentDtoSeverityEnum> get serializer =>
      _$updateSecurityIncidentDtoSeverityEnumSerializer;

  const UpdateSecurityIncidentDtoSeverityEnum._(String name) : super(name);

  static BuiltSet<UpdateSecurityIncidentDtoSeverityEnum> get values =>
      _$updateSecurityIncidentDtoSeverityEnumValues;
  static UpdateSecurityIncidentDtoSeverityEnum valueOf(String name) =>
      _$updateSecurityIncidentDtoSeverityEnumValueOf(name);
}

class UpdateSecurityIncidentDtoStatusEnum extends EnumClass {
  /// Status
  @BuiltValueEnumConst(wireName: r'open')
  static const UpdateSecurityIncidentDtoStatusEnum open =
      _$updateSecurityIncidentDtoStatusEnum_open;

  /// Status
  @BuiltValueEnumConst(wireName: r'reported')
  static const UpdateSecurityIncidentDtoStatusEnum reported =
      _$updateSecurityIncidentDtoStatusEnum_reported;

  /// Status
  @BuiltValueEnumConst(wireName: r'investigating')
  static const UpdateSecurityIncidentDtoStatusEnum investigating =
      _$updateSecurityIncidentDtoStatusEnum_investigating;

  /// Status
  @BuiltValueEnumConst(wireName: r'resolved')
  static const UpdateSecurityIncidentDtoStatusEnum resolved =
      _$updateSecurityIncidentDtoStatusEnum_resolved;

  /// Status
  @BuiltValueEnumConst(wireName: r'closed')
  static const UpdateSecurityIncidentDtoStatusEnum closed =
      _$updateSecurityIncidentDtoStatusEnum_closed;

  static Serializer<UpdateSecurityIncidentDtoStatusEnum> get serializer =>
      _$updateSecurityIncidentDtoStatusEnumSerializer;

  const UpdateSecurityIncidentDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateSecurityIncidentDtoStatusEnum> get values =>
      _$updateSecurityIncidentDtoStatusEnumValues;
  static UpdateSecurityIncidentDtoStatusEnum valueOf(String name) =>
      _$updateSecurityIncidentDtoStatusEnumValueOf(name);
}
