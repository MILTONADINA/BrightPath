//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_assignment_decision_dto.g.dart';

/// PlacementAssignmentDecisionDto
///
/// Properties:
/// * [intentId] - Retain the same intent UUID across online retries
/// * [action]
/// * [priorId]
/// * [reason]
/// * [evidenceRef] - Reference only; never clinical content
/// * [evidenceProvenance]
/// * [effectiveFrom] - ISO calendar day or instant with an explicit timezone
/// * [effectiveTo]
/// * [dormitoryId]
/// * [staffUserId]
/// * [capability]
@BuiltValue()
abstract class PlacementAssignmentDecisionDto
    implements
        Built<PlacementAssignmentDecisionDto,
            PlacementAssignmentDecisionDtoBuilder> {
  /// Retain the same intent UUID across online retries
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'action')
  PlacementAssignmentDecisionDtoActionEnum get action;
  // enum actionEnum {  ISSUE,  CORRECT,  REVOKE,  };

  @BuiltValueField(wireName: r'prior_id')
  String? get priorId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Reference only; never clinical content
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'evidence_provenance')
  String get evidenceProvenance;

  /// ISO calendar day or instant with an explicit timezone
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  @BuiltValueField(wireName: r'dormitory_id')
  String get dormitoryId;

  @BuiltValueField(wireName: r'staff_user_id')
  String get staffUserId;

  @BuiltValueField(wireName: r'capability')
  PlacementAssignmentDecisionDtoCapabilityEnum get capability;
  // enum capabilityEnum {  BOARDING_PLACE,  BOARDING_OCCUPANCY,  };

  PlacementAssignmentDecisionDto._();

  factory PlacementAssignmentDecisionDto(
          [void updates(PlacementAssignmentDecisionDtoBuilder b)]) =
      _$PlacementAssignmentDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementAssignmentDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementAssignmentDecisionDto> get serializer =>
      _$PlacementAssignmentDecisionDtoSerializer();
}

class _$PlacementAssignmentDecisionDtoSerializer
    implements PrimitiveSerializer<PlacementAssignmentDecisionDto> {
  @override
  final Iterable<Type> types = const [
    PlacementAssignmentDecisionDto,
    _$PlacementAssignmentDecisionDto
  ];

  @override
  final String wireName = r'PlacementAssignmentDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementAssignmentDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(PlacementAssignmentDecisionDtoActionEnum),
    );
    if (object.priorId != null) {
      yield r'prior_id';
      yield serializers.serialize(
        object.priorId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'evidence_provenance';
    yield serializers.serialize(
      object.evidenceProvenance,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'dormitory_id';
    yield serializers.serialize(
      object.dormitoryId,
      specifiedType: const FullType(String),
    );
    yield r'staff_user_id';
    yield serializers.serialize(
      object.staffUserId,
      specifiedType: const FullType(String),
    );
    yield r'capability';
    yield serializers.serialize(
      object.capability,
      specifiedType:
          const FullType(PlacementAssignmentDecisionDtoCapabilityEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementAssignmentDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required PlacementAssignmentDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(PlacementAssignmentDecisionDtoActionEnum),
          ) as PlacementAssignmentDecisionDtoActionEnum;
          result.action = valueDes;
          break;
        case r'prior_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.priorId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidence_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'evidence_provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceProvenance = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'dormitory_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.dormitoryId = valueDes;
          break;
        case r'staff_user_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffUserId = valueDes;
          break;
        case r'capability':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(PlacementAssignmentDecisionDtoCapabilityEnum),
          ) as PlacementAssignmentDecisionDtoCapabilityEnum;
          result.capability = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementAssignmentDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementAssignmentDecisionDtoBuilder();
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

class PlacementAssignmentDecisionDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ISSUE')
  static const PlacementAssignmentDecisionDtoActionEnum ISSUE =
      _$placementAssignmentDecisionDtoActionEnum_ISSUE;
  @BuiltValueEnumConst(wireName: r'CORRECT')
  static const PlacementAssignmentDecisionDtoActionEnum CORRECT =
      _$placementAssignmentDecisionDtoActionEnum_CORRECT;
  @BuiltValueEnumConst(wireName: r'REVOKE')
  static const PlacementAssignmentDecisionDtoActionEnum REVOKE =
      _$placementAssignmentDecisionDtoActionEnum_REVOKE;

  static Serializer<PlacementAssignmentDecisionDtoActionEnum> get serializer =>
      _$placementAssignmentDecisionDtoActionEnumSerializer;

  const PlacementAssignmentDecisionDtoActionEnum._(String name) : super(name);

  static BuiltSet<PlacementAssignmentDecisionDtoActionEnum> get values =>
      _$placementAssignmentDecisionDtoActionEnumValues;
  static PlacementAssignmentDecisionDtoActionEnum valueOf(String name) =>
      _$placementAssignmentDecisionDtoActionEnumValueOf(name);
}

class PlacementAssignmentDecisionDtoCapabilityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'BOARDING_PLACE')
  static const PlacementAssignmentDecisionDtoCapabilityEnum BOARDING_PLACE =
      _$placementAssignmentDecisionDtoCapabilityEnum_BOARDING_PLACE;
  @BuiltValueEnumConst(wireName: r'BOARDING_OCCUPANCY')
  static const PlacementAssignmentDecisionDtoCapabilityEnum BOARDING_OCCUPANCY =
      _$placementAssignmentDecisionDtoCapabilityEnum_BOARDING_OCCUPANCY;

  static Serializer<PlacementAssignmentDecisionDtoCapabilityEnum>
      get serializer =>
          _$placementAssignmentDecisionDtoCapabilityEnumSerializer;

  const PlacementAssignmentDecisionDtoCapabilityEnum._(String name)
      : super(name);

  static BuiltSet<PlacementAssignmentDecisionDtoCapabilityEnum> get values =>
      _$placementAssignmentDecisionDtoCapabilityEnumValues;
  static PlacementAssignmentDecisionDtoCapabilityEnum valueOf(String name) =>
      _$placementAssignmentDecisionDtoCapabilityEnumValueOf(name);
}
