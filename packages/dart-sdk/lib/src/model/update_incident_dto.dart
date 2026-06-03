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
@BuiltValue()
abstract class UpdateIncidentDto implements Built<UpdateIncidentDto, UpdateIncidentDtoBuilder> {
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

  UpdateIncidentDto._();

  factory UpdateIncidentDto([void updates(UpdateIncidentDtoBuilder b)]) = _$UpdateIncidentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateIncidentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateIncidentDto> get serializer => _$UpdateIncidentDtoSerializer();
}

class _$UpdateIncidentDtoSerializer implements PrimitiveSerializer<UpdateIncidentDto> {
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
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateIncidentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object, specifiedType: specifiedType).toList();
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
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.incidentType = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.description = valueDes;
          break;
        case r'severity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.severity = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'location':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.location = valueDes;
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

