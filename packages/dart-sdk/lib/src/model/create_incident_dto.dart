//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_incident_dto.g.dart';

/// CreateIncidentDto
///
/// Properties:
/// * [id] - Client-supplied id (offline idempotency)
/// * [incidentType] - Incident type
/// * [severity]
/// * [title]
/// * [description]
/// * [location]
/// * [occurredAt] - When the incident occurred (defaults to now)
/// * [actionTaken]
@BuiltValue()
abstract class CreateIncidentDto
    implements Built<CreateIncidentDto, CreateIncidentDtoBuilder> {
  /// Client-supplied id (offline idempotency)
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Incident type
  @BuiltValueField(wireName: r'incident_type')
  String get incidentType;

  @BuiltValueField(wireName: r'severity')
  CreateIncidentDtoSeverityEnum get severity;
  // enum severityEnum {  low,  medium,  high,  critical,  };

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String get description;

  @BuiltValueField(wireName: r'location')
  String get location;

  /// When the incident occurred (defaults to now)
  @BuiltValueField(wireName: r'occurred_at')
  DateTime? get occurredAt;

  @BuiltValueField(wireName: r'action_taken')
  String? get actionTaken;

  CreateIncidentDto._();

  factory CreateIncidentDto([void updates(CreateIncidentDtoBuilder b)]) =
      _$CreateIncidentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateIncidentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateIncidentDto> get serializer =>
      _$CreateIncidentDtoSerializer();
}

class _$CreateIncidentDtoSerializer
    implements PrimitiveSerializer<CreateIncidentDto> {
  @override
  final Iterable<Type> types = const [CreateIncidentDto, _$CreateIncidentDto];

  @override
  final String wireName = r'CreateIncidentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateIncidentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
      specifiedType: const FullType(CreateIncidentDtoSeverityEnum),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    yield r'location';
    yield serializers.serialize(
      object.location,
      specifiedType: const FullType(String),
    );
    if (object.occurredAt != null) {
      yield r'occurred_at';
      yield serializers.serialize(
        object.occurredAt,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.actionTaken != null) {
      yield r'action_taken';
      yield serializers.serialize(
        object.actionTaken,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateIncidentDto object, {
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
    required CreateIncidentDtoBuilder result,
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
                      CreateIncidentDtoSeverityEnum,
                    ),
                  )
                  as CreateIncidentDtoSeverityEnum;
          result.severity = valueDes;
          break;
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
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
          break;
        case r'occurred_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.occurredAt = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateIncidentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateIncidentDtoBuilder();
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

class CreateIncidentDtoSeverityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'low')
  static const CreateIncidentDtoSeverityEnum low =
      _$createIncidentDtoSeverityEnum_low;
  @BuiltValueEnumConst(wireName: r'medium')
  static const CreateIncidentDtoSeverityEnum medium =
      _$createIncidentDtoSeverityEnum_medium;
  @BuiltValueEnumConst(wireName: r'high')
  static const CreateIncidentDtoSeverityEnum high =
      _$createIncidentDtoSeverityEnum_high;
  @BuiltValueEnumConst(wireName: r'critical')
  static const CreateIncidentDtoSeverityEnum critical =
      _$createIncidentDtoSeverityEnum_critical;

  static Serializer<CreateIncidentDtoSeverityEnum> get serializer =>
      _$createIncidentDtoSeverityEnumSerializer;

  const CreateIncidentDtoSeverityEnum._(String name) : super(name);

  static BuiltSet<CreateIncidentDtoSeverityEnum> get values =>
      _$createIncidentDtoSeverityEnumValues;
  static CreateIncidentDtoSeverityEnum valueOf(String name) =>
      _$createIncidentDtoSeverityEnumValueOf(name);
}
