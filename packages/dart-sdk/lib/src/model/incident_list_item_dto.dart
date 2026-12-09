//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/incident_location_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'incident_list_item_dto.g.dart';

/// IncidentListItemDto
///
/// Properties:
/// * [id]
/// * [tripId]
/// * [kind]
/// * [escalationState]
/// * [location]
/// * [capturedAt]
@BuiltValue()
abstract class IncidentListItemDto
    implements Built<IncidentListItemDto, IncidentListItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tripId')
  String get tripId;

  @BuiltValueField(wireName: r'kind')
  String get kind;

  @BuiltValueField(wireName: r'escalationState')
  IncidentListItemDtoEscalationStateEnum get escalationState;
  // enum escalationStateEnum {  none,  escalated,  };

  @BuiltValueField(wireName: r'location')
  IncidentLocationDto get location;

  @BuiltValueField(wireName: r'capturedAt')
  DateTime get capturedAt;

  IncidentListItemDto._();

  factory IncidentListItemDto([void updates(IncidentListItemDtoBuilder b)]) =
      _$IncidentListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IncidentListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IncidentListItemDto> get serializer =>
      _$IncidentListItemDtoSerializer();
}

class _$IncidentListItemDtoSerializer
    implements PrimitiveSerializer<IncidentListItemDto> {
  @override
  final Iterable<Type> types = const [
    IncidentListItemDto,
    _$IncidentListItemDto,
  ];

  @override
  final String wireName = r'IncidentListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IncidentListItemDto object, {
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
    yield r'escalationState';
    yield serializers.serialize(
      object.escalationState,
      specifiedType: const FullType(IncidentListItemDtoEscalationStateEnum),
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
    IncidentListItemDto object, {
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
    required IncidentListItemDtoBuilder result,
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
        case r'escalationState':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IncidentListItemDtoEscalationStateEnum,
                    ),
                  )
                  as IncidentListItemDtoEscalationStateEnum;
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
  IncidentListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IncidentListItemDtoBuilder();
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

class IncidentListItemDtoEscalationStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const IncidentListItemDtoEscalationStateEnum none =
      _$incidentListItemDtoEscalationStateEnum_none;
  @BuiltValueEnumConst(wireName: r'escalated')
  static const IncidentListItemDtoEscalationStateEnum escalated =
      _$incidentListItemDtoEscalationStateEnum_escalated;

  static Serializer<IncidentListItemDtoEscalationStateEnum> get serializer =>
      _$incidentListItemDtoEscalationStateEnumSerializer;

  const IncidentListItemDtoEscalationStateEnum._(String name) : super(name);

  static BuiltSet<IncidentListItemDtoEscalationStateEnum> get values =>
      _$incidentListItemDtoEscalationStateEnumValues;
  static IncidentListItemDtoEscalationStateEnum valueOf(String name) =>
      _$incidentListItemDtoEscalationStateEnumValueOf(name);
}
