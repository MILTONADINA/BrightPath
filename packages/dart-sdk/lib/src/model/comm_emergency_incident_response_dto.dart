//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_emergency_incident_response_dto.g.dart';

/// CommEmergencyIncidentResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [state]
/// * [purposeCode]
/// * [templateKey]
/// * [confirmations] - Distinct confirmers other than the initiator
/// * [exceptionReason]
/// * [afterActionRef]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class CommEmergencyIncidentResponseDto
    implements
        Built<
          CommEmergencyIncidentResponseDto,
          CommEmergencyIncidentResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'state')
  CommEmergencyIncidentResponseDtoStateEnum get state;
  // enum stateEnum {  initiated,  confirmed,  escalated,  acknowledged,  cancelled,  closed,  };

  @BuiltValueField(wireName: r'purpose_code')
  String get purposeCode;

  @BuiltValueField(wireName: r'template_key')
  String? get templateKey;

  /// Distinct confirmers other than the initiator
  @BuiltValueField(wireName: r'confirmations')
  num get confirmations;

  @BuiltValueField(wireName: r'exception_reason')
  String? get exceptionReason;

  @BuiltValueField(wireName: r'after_action_ref')
  String? get afterActionRef;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  CommEmergencyIncidentResponseDto._();

  factory CommEmergencyIncidentResponseDto([
    void updates(CommEmergencyIncidentResponseDtoBuilder b),
  ]) = _$CommEmergencyIncidentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommEmergencyIncidentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommEmergencyIncidentResponseDto> get serializer =>
      _$CommEmergencyIncidentResponseDtoSerializer();
}

class _$CommEmergencyIncidentResponseDtoSerializer
    implements PrimitiveSerializer<CommEmergencyIncidentResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommEmergencyIncidentResponseDto,
    _$CommEmergencyIncidentResponseDto,
  ];

  @override
  final String wireName = r'CommEmergencyIncidentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommEmergencyIncidentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(CommEmergencyIncidentResponseDtoStateEnum),
    );
    yield r'purpose_code';
    yield serializers.serialize(
      object.purposeCode,
      specifiedType: const FullType(String),
    );
    yield r'template_key';
    yield object.templateKey == null
        ? null
        : serializers.serialize(
            object.templateKey,
            specifiedType: const FullType.nullable(String),
          );
    yield r'confirmations';
    yield serializers.serialize(
      object.confirmations,
      specifiedType: const FullType(num),
    );
    yield r'exception_reason';
    yield object.exceptionReason == null
        ? null
        : serializers.serialize(
            object.exceptionReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'after_action_ref';
    yield object.afterActionRef == null
        ? null
        : serializers.serialize(
            object.afterActionRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommEmergencyIncidentResponseDto object, {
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
    required CommEmergencyIncidentResponseDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommEmergencyIncidentResponseDtoStateEnum,
                    ),
                  )
                  as CommEmergencyIncidentResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'purpose_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purposeCode = valueDes;
          break;
        case r'template_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.templateKey = valueDes;
          break;
        case r'confirmations':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.confirmations = valueDes;
          break;
        case r'exception_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.exceptionReason = valueDes;
          break;
        case r'after_action_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.afterActionRef = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommEmergencyIncidentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommEmergencyIncidentResponseDtoBuilder();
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

class CommEmergencyIncidentResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'initiated')
  static const CommEmergencyIncidentResponseDtoStateEnum initiated =
      _$commEmergencyIncidentResponseDtoStateEnum_initiated;
  @BuiltValueEnumConst(wireName: r'confirmed')
  static const CommEmergencyIncidentResponseDtoStateEnum confirmed =
      _$commEmergencyIncidentResponseDtoStateEnum_confirmed;
  @BuiltValueEnumConst(wireName: r'escalated')
  static const CommEmergencyIncidentResponseDtoStateEnum escalated =
      _$commEmergencyIncidentResponseDtoStateEnum_escalated;
  @BuiltValueEnumConst(wireName: r'acknowledged')
  static const CommEmergencyIncidentResponseDtoStateEnum acknowledged =
      _$commEmergencyIncidentResponseDtoStateEnum_acknowledged;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const CommEmergencyIncidentResponseDtoStateEnum cancelled =
      _$commEmergencyIncidentResponseDtoStateEnum_cancelled;
  @BuiltValueEnumConst(wireName: r'closed')
  static const CommEmergencyIncidentResponseDtoStateEnum closed =
      _$commEmergencyIncidentResponseDtoStateEnum_closed;

  static Serializer<CommEmergencyIncidentResponseDtoStateEnum> get serializer =>
      _$commEmergencyIncidentResponseDtoStateEnumSerializer;

  const CommEmergencyIncidentResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<CommEmergencyIncidentResponseDtoStateEnum> get values =>
      _$commEmergencyIncidentResponseDtoStateEnumValues;
  static CommEmergencyIncidentResponseDtoStateEnum valueOf(String name) =>
      _$commEmergencyIncidentResponseDtoStateEnumValueOf(name);
}
