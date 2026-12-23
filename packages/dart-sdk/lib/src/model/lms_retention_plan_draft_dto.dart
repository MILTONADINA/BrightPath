//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_plan_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_retention_plan_draft_dto.g.dart';

/// LmsRetentionPlanDraftDto
///
/// Properties:
/// * [schoolId]
/// * [intentId]
/// * [baseVersion]
/// * [reason]
/// * [evidenceRef]
/// * [action]
/// * [planKey]
/// * [policyRef]
/// * [items]
@BuiltValue()
abstract class LmsRetentionPlanDraftDto
    implements
        Built<LmsRetentionPlanDraftDto, LmsRetentionPlanDraftDtoBuilder> {
  @BuiltValueField(wireName: r'schoolId')
  String get schoolId;

  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'baseVersion')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'action')
  LmsRetentionPlanDraftDtoActionEnum get action;
  // enum actionEnum {  approve,  withdraw,  };

  @BuiltValueField(wireName: r'planKey')
  String get planKey;

  @BuiltValueField(wireName: r'policyRef')
  String get policyRef;

  @BuiltValueField(wireName: r'items')
  BuiltList<LmsPlanItemDto> get items;

  LmsRetentionPlanDraftDto._();

  factory LmsRetentionPlanDraftDto(
          [void updates(LmsRetentionPlanDraftDtoBuilder b)]) =
      _$LmsRetentionPlanDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsRetentionPlanDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsRetentionPlanDraftDto> get serializer =>
      _$LmsRetentionPlanDraftDtoSerializer();
}

class _$LmsRetentionPlanDraftDtoSerializer
    implements PrimitiveSerializer<LmsRetentionPlanDraftDto> {
  @override
  final Iterable<Type> types = const [
    LmsRetentionPlanDraftDto,
    _$LmsRetentionPlanDraftDto
  ];

  @override
  final String wireName = r'LmsRetentionPlanDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsRetentionPlanDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'schoolId';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'baseVersion';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidenceRef';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(LmsRetentionPlanDraftDtoActionEnum),
    );
    yield r'planKey';
    yield serializers.serialize(
      object.planKey,
      specifiedType: const FullType(String),
    );
    yield r'policyRef';
    yield serializers.serialize(
      object.policyRef,
      specifiedType: const FullType(String),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(LmsPlanItemDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsRetentionPlanDraftDto object, {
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
    required LmsRetentionPlanDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'schoolId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schoolId = valueDes;
          break;
        case r'intentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'baseVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidenceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LmsRetentionPlanDraftDtoActionEnum),
          ) as LmsRetentionPlanDraftDtoActionEnum;
          result.action = valueDes;
          break;
        case r'planKey':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.planKey = valueDes;
          break;
        case r'policyRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyRef = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(LmsPlanItemDto)]),
          ) as BuiltList<LmsPlanItemDto>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsRetentionPlanDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsRetentionPlanDraftDtoBuilder();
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

class LmsRetentionPlanDraftDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approve')
  static const LmsRetentionPlanDraftDtoActionEnum approve =
      _$lmsRetentionPlanDraftDtoActionEnum_approve;
  @BuiltValueEnumConst(wireName: r'withdraw')
  static const LmsRetentionPlanDraftDtoActionEnum withdraw =
      _$lmsRetentionPlanDraftDtoActionEnum_withdraw;

  static Serializer<LmsRetentionPlanDraftDtoActionEnum> get serializer =>
      _$lmsRetentionPlanDraftDtoActionEnumSerializer;

  const LmsRetentionPlanDraftDtoActionEnum._(String name) : super(name);

  static BuiltSet<LmsRetentionPlanDraftDtoActionEnum> get values =>
      _$lmsRetentionPlanDraftDtoActionEnumValues;
  static LmsRetentionPlanDraftDtoActionEnum valueOf(String name) =>
      _$lmsRetentionPlanDraftDtoActionEnumValueOf(name);
}
