//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_fee_policy_dto.g.dart';

/// UpdateFeePolicyDto
///
/// Properties:
/// * [cohortGradeLevelId] - Grade level cohort. Set this or cohort_all_grades, never both.
/// * [cohortAllGrades] - Explicit all-grades cohort. Set this or cohort_grade_level_id, never both.
/// * [currency] - ISO 4217 currency code, uppercase, three letters.
/// * [dueRule] - Due rule: day of month, or days after the issue date.
/// * [dueOffset] - Due offset: 1-31 for day_of_month, 1-366 for days_after_issue.
/// * [discountPrecedence] - Ordered discount precedence, highest first. Unique entries, at most 10.
/// * [feeStructureIds] - Fee structure IDs included in the policy. At most 100.
/// * [feeItemIds] - Current fee item IDs of the school, year, currency and cohort of the draft (FR-015.a). At most 100.
/// * [name] - Policy name
/// * [expectedRevision] - Draft revision the caller last read. A mismatch returns 409.
@BuiltValue()
abstract class UpdateFeePolicyDto
    implements Built<UpdateFeePolicyDto, UpdateFeePolicyDtoBuilder> {
  /// Grade level cohort. Set this or cohort_all_grades, never both.
  @BuiltValueField(wireName: r'cohort_grade_level_id')
  String? get cohortGradeLevelId;

  /// Explicit all-grades cohort. Set this or cohort_grade_level_id, never both.
  @BuiltValueField(wireName: r'cohort_all_grades')
  bool? get cohortAllGrades;

  /// ISO 4217 currency code, uppercase, three letters.
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  /// Due rule: day of month, or days after the issue date.
  @BuiltValueField(wireName: r'due_rule')
  UpdateFeePolicyDtoDueRuleEnum? get dueRule;
  // enum dueRuleEnum {  day_of_month,  days_after_issue,  };

  /// Due offset: 1-31 for day_of_month, 1-366 for days_after_issue.
  @BuiltValueField(wireName: r'due_offset')
  int? get dueOffset;

  /// Ordered discount precedence, highest first. Unique entries, at most 10.
  @BuiltValueField(wireName: r'discount_precedence')
  BuiltList<String>? get discountPrecedence;

  /// Fee structure IDs included in the policy. At most 100.
  @BuiltValueField(wireName: r'fee_structure_ids')
  BuiltList<String>? get feeStructureIds;

  /// Current fee item IDs of the school, year, currency and cohort of the draft (FR-015.a). At most 100.
  @BuiltValueField(wireName: r'fee_item_ids')
  BuiltList<String>? get feeItemIds;

  /// Policy name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Draft revision the caller last read. A mismatch returns 409.
  @BuiltValueField(wireName: r'expected_revision')
  int get expectedRevision;

  UpdateFeePolicyDto._();

  factory UpdateFeePolicyDto([void updates(UpdateFeePolicyDtoBuilder b)]) =
      _$UpdateFeePolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateFeePolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateFeePolicyDto> get serializer =>
      _$UpdateFeePolicyDtoSerializer();
}

class _$UpdateFeePolicyDtoSerializer
    implements PrimitiveSerializer<UpdateFeePolicyDto> {
  @override
  final Iterable<Type> types = const [UpdateFeePolicyDto, _$UpdateFeePolicyDto];

  @override
  final String wireName = r'UpdateFeePolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateFeePolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.cohortGradeLevelId != null) {
      yield r'cohort_grade_level_id';
      yield serializers.serialize(
        object.cohortGradeLevelId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.cohortAllGrades != null) {
      yield r'cohort_all_grades';
      yield serializers.serialize(
        object.cohortAllGrades,
        specifiedType: const FullType(bool),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.dueRule != null) {
      yield r'due_rule';
      yield serializers.serialize(
        object.dueRule,
        specifiedType: const FullType.nullable(UpdateFeePolicyDtoDueRuleEnum),
      );
    }
    if (object.dueOffset != null) {
      yield r'due_offset';
      yield serializers.serialize(
        object.dueOffset,
        specifiedType: const FullType.nullable(int),
      );
    }
    if (object.discountPrecedence != null) {
      yield r'discount_precedence';
      yield serializers.serialize(
        object.discountPrecedence,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.feeStructureIds != null) {
      yield r'fee_structure_ids';
      yield serializers.serialize(
        object.feeStructureIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.feeItemIds != null) {
      yield r'fee_item_ids';
      yield serializers.serialize(
        object.feeItemIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    yield r'expected_revision';
    yield serializers.serialize(
      object.expectedRevision,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateFeePolicyDto object, {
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
    required UpdateFeePolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'cohort_grade_level_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.cohortGradeLevelId = valueDes;
          break;
        case r'cohort_all_grades':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.cohortAllGrades = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'due_rule':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType.nullable(UpdateFeePolicyDtoDueRuleEnum),
          ) as UpdateFeePolicyDtoDueRuleEnum?;
          if (valueDes == null) continue;
          result.dueRule = valueDes;
          break;
        case r'due_offset':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(int),
          ) as int?;
          if (valueDes == null) continue;
          result.dueOffset = valueDes;
          break;
        case r'discount_precedence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.discountPrecedence.replace(valueDes);
          break;
        case r'fee_structure_ids':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.feeStructureIds.replace(valueDes);
          break;
        case r'fee_item_ids':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.feeItemIds.replace(valueDes);
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'expected_revision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.expectedRevision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateFeePolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateFeePolicyDtoBuilder();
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

class UpdateFeePolicyDtoDueRuleEnum extends EnumClass {
  /// Due rule: day of month, or days after the issue date.
  @BuiltValueEnumConst(wireName: r'day_of_month')
  static const UpdateFeePolicyDtoDueRuleEnum dayOfMonth =
      _$updateFeePolicyDtoDueRuleEnum_dayOfMonth;

  /// Due rule: day of month, or days after the issue date.
  @BuiltValueEnumConst(wireName: r'days_after_issue')
  static const UpdateFeePolicyDtoDueRuleEnum daysAfterIssue =
      _$updateFeePolicyDtoDueRuleEnum_daysAfterIssue;

  static Serializer<UpdateFeePolicyDtoDueRuleEnum> get serializer =>
      _$updateFeePolicyDtoDueRuleEnumSerializer;

  const UpdateFeePolicyDtoDueRuleEnum._(String name) : super(name);

  static BuiltSet<UpdateFeePolicyDtoDueRuleEnum> get values =>
      _$updateFeePolicyDtoDueRuleEnumValues;
  static UpdateFeePolicyDtoDueRuleEnum valueOf(String name) =>
      _$updateFeePolicyDtoDueRuleEnumValueOf(name);
}
