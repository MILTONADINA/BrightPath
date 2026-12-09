//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/escalation_record_dto.dart';
import 'package:brightpath_api/src/model/escalated_incident_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'escalation_response_dto.g.dart';

/// EscalationResponseDto
///
/// Properties:
/// * [escalation]
/// * [incident]
/// * [outboundContact] - The server makes no outbound call
/// * [duplicate] - True when the first escalation was returned
@BuiltValue()
abstract class EscalationResponseDto
    implements Built<EscalationResponseDto, EscalationResponseDtoBuilder> {
  @BuiltValueField(wireName: r'escalation')
  EscalationRecordDto get escalation;

  @BuiltValueField(wireName: r'incident')
  EscalatedIncidentDto get incident;

  /// The server makes no outbound call
  @BuiltValueField(wireName: r'outboundContact')
  EscalationResponseDtoOutboundContactEnum get outboundContact;
  // enum outboundContactEnum {  never,  };

  /// True when the first escalation was returned
  @BuiltValueField(wireName: r'duplicate')
  bool get duplicate;

  EscalationResponseDto._();

  factory EscalationResponseDto([
    void updates(EscalationResponseDtoBuilder b),
  ]) = _$EscalationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EscalationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EscalationResponseDto> get serializer =>
      _$EscalationResponseDtoSerializer();
}

class _$EscalationResponseDtoSerializer
    implements PrimitiveSerializer<EscalationResponseDto> {
  @override
  final Iterable<Type> types = const [
    EscalationResponseDto,
    _$EscalationResponseDto,
  ];

  @override
  final String wireName = r'EscalationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EscalationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'escalation';
    yield serializers.serialize(
      object.escalation,
      specifiedType: const FullType(EscalationRecordDto),
    );
    yield r'incident';
    yield serializers.serialize(
      object.incident,
      specifiedType: const FullType(EscalatedIncidentDto),
    );
    yield r'outboundContact';
    yield serializers.serialize(
      object.outboundContact,
      specifiedType: const FullType(EscalationResponseDtoOutboundContactEnum),
    );
    yield r'duplicate';
    yield serializers.serialize(
      object.duplicate,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EscalationResponseDto object, {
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
    required EscalationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'escalation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(EscalationRecordDto),
                  )
                  as EscalationRecordDto;
          result.escalation.replace(valueDes);
          break;
        case r'incident':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(EscalatedIncidentDto),
                  )
                  as EscalatedIncidentDto;
          result.incident.replace(valueDes);
          break;
        case r'outboundContact':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EscalationResponseDtoOutboundContactEnum,
                    ),
                  )
                  as EscalationResponseDtoOutboundContactEnum;
          result.outboundContact = valueDes;
          break;
        case r'duplicate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.duplicate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EscalationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EscalationResponseDtoBuilder();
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

class EscalationResponseDtoOutboundContactEnum extends EnumClass {
  /// The server makes no outbound call
  @BuiltValueEnumConst(wireName: r'never')
  static const EscalationResponseDtoOutboundContactEnum never =
      _$escalationResponseDtoOutboundContactEnum_never;

  static Serializer<EscalationResponseDtoOutboundContactEnum> get serializer =>
      _$escalationResponseDtoOutboundContactEnumSerializer;

  const EscalationResponseDtoOutboundContactEnum._(String name) : super(name);

  static BuiltSet<EscalationResponseDtoOutboundContactEnum> get values =>
      _$escalationResponseDtoOutboundContactEnumValues;
  static EscalationResponseDtoOutboundContactEnum valueOf(String name) =>
      _$escalationResponseDtoOutboundContactEnumValueOf(name);
}
