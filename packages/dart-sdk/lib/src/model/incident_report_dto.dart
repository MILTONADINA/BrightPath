//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/incident_location_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'incident_report_dto.g.dart';

/// IncidentReportDto
///
/// Properties:
/// * [id]
/// * [tripId]
/// * [kind]
/// * [recordKind]
/// * [isFinding] - Always false: a report is not a finding
/// * [safetyStatus]
/// * [outboundContact] - Recording never contacts police or any external party
/// * [escalationState]
/// * [location]
/// * [capturedAt]
@BuiltValue()
abstract class IncidentReportDto
    implements Built<IncidentReportDto, IncidentReportDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tripId')
  String get tripId;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'recordKind')
  IncidentReportDtoRecordKindEnum get recordKind;
  // enum recordKindEnum {  report,  };

  /// Always false: a report is not a finding
  @BuiltValueField(wireName: r'isFinding')
  bool get isFinding;

  @BuiltValueField(wireName: r'safetyStatus')
  IncidentReportDtoSafetyStatusEnum get safetyStatus;
  // enum safetyStatusEnum {  unconfirmed,  };

  /// Recording never contacts police or any external party
  @BuiltValueField(wireName: r'outboundContact')
  IncidentReportDtoOutboundContactEnum get outboundContact;
  // enum outboundContactEnum {  never,  };

  @BuiltValueField(wireName: r'escalationState')
  IncidentReportDtoEscalationStateEnum get escalationState;
  // enum escalationStateEnum {  none,  escalated,  };

  @BuiltValueField(wireName: r'location')
  IncidentLocationDto get location;

  @BuiltValueField(wireName: r'capturedAt')
  DateTime get capturedAt;

  IncidentReportDto._();

  factory IncidentReportDto([void updates(IncidentReportDtoBuilder b)]) =
      _$IncidentReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IncidentReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IncidentReportDto> get serializer =>
      _$IncidentReportDtoSerializer();
}

class _$IncidentReportDtoSerializer
    implements PrimitiveSerializer<IncidentReportDto> {
  @override
  final Iterable<Type> types = const [IncidentReportDto, _$IncidentReportDto];

  @override
  final String wireName = r'IncidentReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IncidentReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tripId';
    yield serializers.serialize(
      object.tripId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(String),
    );
    yield r'recordKind';
    yield serializers.serialize(
      object.recordKind,
      specifiedType: const FullType(IncidentReportDtoRecordKindEnum),
    );
    yield r'isFinding';
    yield serializers.serialize(
      object.isFinding,
      specifiedType: const FullType(bool),
    );
    yield r'safetyStatus';
    yield serializers.serialize(
      object.safetyStatus,
      specifiedType: const FullType(IncidentReportDtoSafetyStatusEnum),
    );
    yield r'outboundContact';
    yield serializers.serialize(
      object.outboundContact,
      specifiedType: const FullType(IncidentReportDtoOutboundContactEnum),
    );
    yield r'escalationState';
    yield serializers.serialize(
      object.escalationState,
      specifiedType: const FullType(IncidentReportDtoEscalationStateEnum),
    );
    yield r'location';
    yield serializers.serialize(
      object.location,
      specifiedType: const FullType(IncidentLocationDto),
    );
    yield r'capturedAt';
    yield serializers.serialize(
      object.capturedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IncidentReportDto object, {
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
    required IncidentReportDtoBuilder result,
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
        case r'tripId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tripId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.kind = valueDes;
          break;
        case r'recordKind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IncidentReportDtoRecordKindEnum,
                    ),
                  )
                  as IncidentReportDtoRecordKindEnum;
          result.recordKind = valueDes;
          break;
        case r'isFinding':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isFinding = valueDes;
          break;
        case r'safetyStatus':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IncidentReportDtoSafetyStatusEnum,
                    ),
                  )
                  as IncidentReportDtoSafetyStatusEnum;
          result.safetyStatus = valueDes;
          break;
        case r'outboundContact':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IncidentReportDtoOutboundContactEnum,
                    ),
                  )
                  as IncidentReportDtoOutboundContactEnum;
          result.outboundContact = valueDes;
          break;
        case r'escalationState':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IncidentReportDtoEscalationStateEnum,
                    ),
                  )
                  as IncidentReportDtoEscalationStateEnum;
          result.escalationState = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(IncidentLocationDto),
                  )
                  as IncidentLocationDto;
          result.location.replace(valueDes);
          break;
        case r'capturedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.capturedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IncidentReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IncidentReportDtoBuilder();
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

class IncidentReportDtoRecordKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'report')
  static const IncidentReportDtoRecordKindEnum report =
      _$incidentReportDtoRecordKindEnum_report;

  static Serializer<IncidentReportDtoRecordKindEnum> get serializer =>
      _$incidentReportDtoRecordKindEnumSerializer;

  const IncidentReportDtoRecordKindEnum._(String name) : super(name);

  static BuiltSet<IncidentReportDtoRecordKindEnum> get values =>
      _$incidentReportDtoRecordKindEnumValues;
  static IncidentReportDtoRecordKindEnum valueOf(String name) =>
      _$incidentReportDtoRecordKindEnumValueOf(name);
}

class IncidentReportDtoSafetyStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'unconfirmed')
  static const IncidentReportDtoSafetyStatusEnum unconfirmed =
      _$incidentReportDtoSafetyStatusEnum_unconfirmed;

  static Serializer<IncidentReportDtoSafetyStatusEnum> get serializer =>
      _$incidentReportDtoSafetyStatusEnumSerializer;

  const IncidentReportDtoSafetyStatusEnum._(String name) : super(name);

  static BuiltSet<IncidentReportDtoSafetyStatusEnum> get values =>
      _$incidentReportDtoSafetyStatusEnumValues;
  static IncidentReportDtoSafetyStatusEnum valueOf(String name) =>
      _$incidentReportDtoSafetyStatusEnumValueOf(name);
}

class IncidentReportDtoOutboundContactEnum extends EnumClass {
  /// Recording never contacts police or any external party
  @BuiltValueEnumConst(wireName: r'never')
  static const IncidentReportDtoOutboundContactEnum never =
      _$incidentReportDtoOutboundContactEnum_never;

  static Serializer<IncidentReportDtoOutboundContactEnum> get serializer =>
      _$incidentReportDtoOutboundContactEnumSerializer;

  const IncidentReportDtoOutboundContactEnum._(String name) : super(name);

  static BuiltSet<IncidentReportDtoOutboundContactEnum> get values =>
      _$incidentReportDtoOutboundContactEnumValues;
  static IncidentReportDtoOutboundContactEnum valueOf(String name) =>
      _$incidentReportDtoOutboundContactEnumValueOf(name);
}

class IncidentReportDtoEscalationStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const IncidentReportDtoEscalationStateEnum none =
      _$incidentReportDtoEscalationStateEnum_none;
  @BuiltValueEnumConst(wireName: r'escalated')
  static const IncidentReportDtoEscalationStateEnum escalated =
      _$incidentReportDtoEscalationStateEnum_escalated;

  static Serializer<IncidentReportDtoEscalationStateEnum> get serializer =>
      _$incidentReportDtoEscalationStateEnumSerializer;

  const IncidentReportDtoEscalationStateEnum._(String name) : super(name);

  static BuiltSet<IncidentReportDtoEscalationStateEnum> get values =>
      _$incidentReportDtoEscalationStateEnumValues;
  static IncidentReportDtoEscalationStateEnum valueOf(String name) =>
      _$incidentReportDtoEscalationStateEnumValueOf(name);
}
