//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'escalated_incident_dto.g.dart';

/// EscalatedIncidentDto
///
/// Properties:
/// * [id]
/// * [escalationState]
@BuiltValue()
abstract class EscalatedIncidentDto
    implements Built<EscalatedIncidentDto, EscalatedIncidentDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'escalationState')
  EscalatedIncidentDtoEscalationStateEnum get escalationState;
  // enum escalationStateEnum {  escalated,  };

  EscalatedIncidentDto._();

  factory EscalatedIncidentDto([void updates(EscalatedIncidentDtoBuilder b)]) =
      _$EscalatedIncidentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EscalatedIncidentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EscalatedIncidentDto> get serializer =>
      _$EscalatedIncidentDtoSerializer();
}

class _$EscalatedIncidentDtoSerializer
    implements PrimitiveSerializer<EscalatedIncidentDto> {
  @override
  final Iterable<Type> types = const [
    EscalatedIncidentDto,
    _$EscalatedIncidentDto,
  ];

  @override
  final String wireName = r'EscalatedIncidentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EscalatedIncidentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'escalationState';
    yield serializers.serialize(
      object.escalationState,
      specifiedType: const FullType(EscalatedIncidentDtoEscalationStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EscalatedIncidentDto object, {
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
    required EscalatedIncidentDtoBuilder result,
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
        case r'escalationState':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EscalatedIncidentDtoEscalationStateEnum,
                    ),
                  )
                  as EscalatedIncidentDtoEscalationStateEnum;
          result.escalationState = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EscalatedIncidentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EscalatedIncidentDtoBuilder();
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

class EscalatedIncidentDtoEscalationStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'escalated')
  static const EscalatedIncidentDtoEscalationStateEnum escalated =
      _$escalatedIncidentDtoEscalationStateEnum_escalated;

  static Serializer<EscalatedIncidentDtoEscalationStateEnum> get serializer =>
      _$escalatedIncidentDtoEscalationStateEnumSerializer;

  const EscalatedIncidentDtoEscalationStateEnum._(String name) : super(name);

  static BuiltSet<EscalatedIncidentDtoEscalationStateEnum> get values =>
      _$escalatedIncidentDtoEscalationStateEnumValues;
  static EscalatedIncidentDtoEscalationStateEnum valueOf(String name) =>
      _$escalatedIncidentDtoEscalationStateEnumValueOf(name);
}
