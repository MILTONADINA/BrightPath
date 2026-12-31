//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'welfare_assignment_decision_dto.g.dart';

/// WelfareAssignmentDecisionDto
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
abstract class WelfareAssignmentDecisionDto
    implements
        Built<WelfareAssignmentDecisionDto,
            WelfareAssignmentDecisionDtoBuilder> {
  /// Retain the same intent UUID across online retries
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'action')
  WelfareAssignmentDecisionDtoActionEnum get action;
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
  WelfareAssignmentDecisionDtoCapabilityEnum get capability;
  // enum capabilityEnum {  WELFARE_READ,  WELFARE_WRITE,  };

  WelfareAssignmentDecisionDto._();

  factory WelfareAssignmentDecisionDto(
          [void updates(WelfareAssignmentDecisionDtoBuilder b)]) =
      _$WelfareAssignmentDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WelfareAssignmentDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WelfareAssignmentDecisionDto> get serializer =>
      _$WelfareAssignmentDecisionDtoSerializer();
}

class _$WelfareAssignmentDecisionDtoSerializer
    implements PrimitiveSerializer<WelfareAssignmentDecisionDto> {
  @override
  final Iterable<Type> types = const [
    WelfareAssignmentDecisionDto,
    _$WelfareAssignmentDecisionDto
  ];

  @override
  final String wireName = r'WelfareAssignmentDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WelfareAssignmentDecisionDto object, {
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
      specifiedType: const FullType(WelfareAssignmentDecisionDtoActionEnum),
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
      specifiedType: const FullType(WelfareAssignmentDecisionDtoCapabilityEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WelfareAssignmentDecisionDto object, {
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
    required WelfareAssignmentDecisionDtoBuilder result,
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
                const FullType(WelfareAssignmentDecisionDtoActionEnum),
          ) as WelfareAssignmentDecisionDtoActionEnum;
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
                const FullType(WelfareAssignmentDecisionDtoCapabilityEnum),
          ) as WelfareAssignmentDecisionDtoCapabilityEnum;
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
  WelfareAssignmentDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WelfareAssignmentDecisionDtoBuilder();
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

class WelfareAssignmentDecisionDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ISSUE')
  static const WelfareAssignmentDecisionDtoActionEnum ISSUE =
      _$welfareAssignmentDecisionDtoActionEnum_ISSUE;
  @BuiltValueEnumConst(wireName: r'CORRECT')
  static const WelfareAssignmentDecisionDtoActionEnum CORRECT =
      _$welfareAssignmentDecisionDtoActionEnum_CORRECT;
  @BuiltValueEnumConst(wireName: r'REVOKE')
  static const WelfareAssignmentDecisionDtoActionEnum REVOKE =
      _$welfareAssignmentDecisionDtoActionEnum_REVOKE;

  static Serializer<WelfareAssignmentDecisionDtoActionEnum> get serializer =>
      _$welfareAssignmentDecisionDtoActionEnumSerializer;

  const WelfareAssignmentDecisionDtoActionEnum._(String name) : super(name);

  static BuiltSet<WelfareAssignmentDecisionDtoActionEnum> get values =>
      _$welfareAssignmentDecisionDtoActionEnumValues;
  static WelfareAssignmentDecisionDtoActionEnum valueOf(String name) =>
      _$welfareAssignmentDecisionDtoActionEnumValueOf(name);
}

class WelfareAssignmentDecisionDtoCapabilityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'WELFARE_READ')
  static const WelfareAssignmentDecisionDtoCapabilityEnum WELFARE_READ =
      _$welfareAssignmentDecisionDtoCapabilityEnum_WELFARE_READ;
  @BuiltValueEnumConst(wireName: r'WELFARE_WRITE')
  static const WelfareAssignmentDecisionDtoCapabilityEnum WELFARE_WRITE =
      _$welfareAssignmentDecisionDtoCapabilityEnum_WELFARE_WRITE;

  static Serializer<WelfareAssignmentDecisionDtoCapabilityEnum>
      get serializer => _$welfareAssignmentDecisionDtoCapabilityEnumSerializer;

  const WelfareAssignmentDecisionDtoCapabilityEnum._(String name) : super(name);

  static BuiltSet<WelfareAssignmentDecisionDtoCapabilityEnum> get values =>
      _$welfareAssignmentDecisionDtoCapabilityEnumValues;
  static WelfareAssignmentDecisionDtoCapabilityEnum valueOf(String name) =>
      _$welfareAssignmentDecisionDtoCapabilityEnumValueOf(name);
}
