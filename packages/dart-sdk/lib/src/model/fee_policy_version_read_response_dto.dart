//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/fee_policy_version_read_response_dto_term_choices_inner.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'fee_policy_version_read_response_dto.g.dart';

/// FeePolicyVersionReadResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [policyId]
/// * [status]
/// * [revision]
/// * [versionNo]
/// * [organizationId]
/// * [academicYearId]
/// * [name]
/// * [cohortGradeLevelId]
/// * [cohortAllGrades]
/// * [currency]
/// * [dueRule]
/// * [dueOffset]
/// * [discountPrecedence]
/// * [feeStructureIds]
/// * [feeItemIds]
/// * [lines]
/// * [previewIncomplete] - Draft reads only: a referenced fee cannot be resolved, so the preview lines are incomplete and publication is refused.
/// * [missingFees] - Draft reads only: names of the fees that cannot be resolved.
/// * [createdBy]
/// * [updatedBy]
/// * [publishedBy]
/// * [publishedAt]
/// * [createdAt]
/// * [updatedAt]
/// * [academicYearName]
/// * [cohortGradeLevelName]
/// * [schoolName]
/// * [requiresTerm] - Get only: a line bills per term or is bound to one, so a batch needs a term.
/// * [termChoices] - Get only: the terms of the version year, empty unless a term is needed.
@BuiltValue()
abstract class FeePolicyVersionReadResponseDto
    implements
        Built<FeePolicyVersionReadResponseDto,
            FeePolicyVersionReadResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'policy_id')
  String get policyId;

  @BuiltValueField(wireName: r'status')
  FeePolicyVersionReadResponseDtoStatusEnum get status;
  // enum statusEnum {  draft,  published,  };

  @BuiltValueField(wireName: r'revision')
  int get revision;

  @BuiltValueField(wireName: r'version_no')
  int? get versionNo;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'cohort_grade_level_id')
  String? get cohortGradeLevelId;

  @BuiltValueField(wireName: r'cohort_all_grades')
  bool get cohortAllGrades;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'due_rule')
  FeePolicyVersionReadResponseDtoDueRuleEnum? get dueRule;
  // enum dueRuleEnum {  day_of_month,  days_after_issue,  };

  @BuiltValueField(wireName: r'due_offset')
  int? get dueOffset;

  @BuiltValueField(wireName: r'discount_precedence')
  BuiltList<String> get discountPrecedence;

  @BuiltValueField(wireName: r'fee_structure_ids')
  BuiltList<String> get feeStructureIds;

  @BuiltValueField(wireName: r'fee_item_ids')
  BuiltList<String> get feeItemIds;

  @BuiltValueField(wireName: r'lines')
  BuiltList<JsonObject> get lines;

  /// Draft reads only: a referenced fee cannot be resolved, so the preview lines are incomplete and publication is refused.
  @BuiltValueField(wireName: r'preview_incomplete')
  bool? get previewIncomplete;

  /// Draft reads only: names of the fees that cannot be resolved.
  @BuiltValueField(wireName: r'missing_fees')
  BuiltList<String>? get missingFees;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'updated_by')
  String get updatedBy;

  @BuiltValueField(wireName: r'published_by')
  String? get publishedBy;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'academic_year_name')
  String? get academicYearName;

  @BuiltValueField(wireName: r'cohort_grade_level_name')
  String? get cohortGradeLevelName;

  @BuiltValueField(wireName: r'school_name')
  String? get schoolName;

  /// Get only: a line bills per term or is bound to one, so a batch needs a term.
  @BuiltValueField(wireName: r'requires_term')
  bool? get requiresTerm;

  /// Get only: the terms of the version year, empty unless a term is needed.
  @BuiltValueField(wireName: r'term_choices')
  BuiltList<FeePolicyVersionReadResponseDtoTermChoicesInner>? get termChoices;

  FeePolicyVersionReadResponseDto._();

  factory FeePolicyVersionReadResponseDto(
          [void updates(FeePolicyVersionReadResponseDtoBuilder b)]) =
      _$FeePolicyVersionReadResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FeePolicyVersionReadResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FeePolicyVersionReadResponseDto> get serializer =>
      _$FeePolicyVersionReadResponseDtoSerializer();
}

class _$FeePolicyVersionReadResponseDtoSerializer
    implements PrimitiveSerializer<FeePolicyVersionReadResponseDto> {
  @override
  final Iterable<Type> types = const [
    FeePolicyVersionReadResponseDto,
    _$FeePolicyVersionReadResponseDto
  ];

  @override
  final String wireName = r'FeePolicyVersionReadResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FeePolicyVersionReadResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'policy_id';
    yield serializers.serialize(
      object.policyId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(FeePolicyVersionReadResponseDtoStatusEnum),
    );
    yield r'revision';
    yield serializers.serialize(
      object.revision,
      specifiedType: const FullType(int),
    );
    yield r'version_no';
    yield object.versionNo == null
        ? null
        : serializers.serialize(
            object.versionNo,
            specifiedType: const FullType.nullable(int),
          );
    yield r'organization_id';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'cohort_grade_level_id';
    yield object.cohortGradeLevelId == null
        ? null
        : serializers.serialize(
            object.cohortGradeLevelId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'cohort_all_grades';
    yield serializers.serialize(
      object.cohortAllGrades,
      specifiedType: const FullType(bool),
    );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'due_rule';
    yield object.dueRule == null
        ? null
        : serializers.serialize(
            object.dueRule,
            specifiedType: const FullType.nullable(
                FeePolicyVersionReadResponseDtoDueRuleEnum),
          );
    yield r'due_offset';
    yield object.dueOffset == null
        ? null
        : serializers.serialize(
            object.dueOffset,
            specifiedType: const FullType.nullable(int),
          );
    yield r'discount_precedence';
    yield serializers.serialize(
      object.discountPrecedence,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'fee_structure_ids';
    yield serializers.serialize(
      object.feeStructureIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'fee_item_ids';
    yield serializers.serialize(
      object.feeItemIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'lines';
    yield serializers.serialize(
      object.lines,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    if (object.previewIncomplete != null) {
      yield r'preview_incomplete';
      yield serializers.serialize(
        object.previewIncomplete,
        specifiedType: const FullType(bool),
      );
    }
    if (object.missingFees != null) {
      yield r'missing_fees';
      yield serializers.serialize(
        object.missingFees,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'updated_by';
    yield serializers.serialize(
      object.updatedBy,
      specifiedType: const FullType(String),
    );
    yield r'published_by';
    yield object.publishedBy == null
        ? null
        : serializers.serialize(
            object.publishedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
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
    yield r'academic_year_name';
    yield object.academicYearName == null
        ? null
        : serializers.serialize(
            object.academicYearName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'cohort_grade_level_name';
    yield object.cohortGradeLevelName == null
        ? null
        : serializers.serialize(
            object.cohortGradeLevelName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'school_name';
    yield object.schoolName == null
        ? null
        : serializers.serialize(
            object.schoolName,
            specifiedType: const FullType.nullable(String),
          );
    if (object.requiresTerm != null) {
      yield r'requires_term';
      yield serializers.serialize(
        object.requiresTerm,
        specifiedType: const FullType(bool),
      );
    }
    if (object.termChoices != null) {
      yield r'term_choices';
      yield serializers.serialize(
        object.termChoices,
        specifiedType: const FullType(BuiltList,
            [FullType(FeePolicyVersionReadResponseDtoTermChoicesInner)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    FeePolicyVersionReadResponseDto object, {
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
    required FeePolicyVersionReadResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'policy_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyId = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(FeePolicyVersionReadResponseDtoStatusEnum),
          ) as FeePolicyVersionReadResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'revision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.revision = valueDes;
          break;
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(int),
          ) as int?;
          if (valueDes == null) continue;
          result.versionNo = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.academicYearId = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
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
            specifiedType: const FullType.nullable(
                FeePolicyVersionReadResponseDtoDueRuleEnum),
          ) as FeePolicyVersionReadResponseDtoDueRuleEnum?;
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
        case r'lines':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
          ) as BuiltList<JsonObject>;
          result.lines.replace(valueDes);
          break;
        case r'preview_incomplete':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.previewIncomplete = valueDes;
          break;
        case r'missing_fees':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.missingFees.replace(valueDes);
          break;
        case r'created_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.createdBy = valueDes;
          break;
        case r'updated_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.updatedBy = valueDes;
          break;
        case r'published_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.publishedBy = valueDes;
          break;
        case r'published_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'academic_year_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.academicYearName = valueDes;
          break;
        case r'cohort_grade_level_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.cohortGradeLevelName = valueDes;
          break;
        case r'school_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.schoolName = valueDes;
          break;
        case r'requires_term':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.requiresTerm = valueDes;
          break;
        case r'term_choices':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList,
                [FullType(FeePolicyVersionReadResponseDtoTermChoicesInner)]),
          ) as BuiltList<FeePolicyVersionReadResponseDtoTermChoicesInner>;
          result.termChoices.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FeePolicyVersionReadResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FeePolicyVersionReadResponseDtoBuilder();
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

class FeePolicyVersionReadResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const FeePolicyVersionReadResponseDtoStatusEnum draft =
      _$feePolicyVersionReadResponseDtoStatusEnum_draft;
  @BuiltValueEnumConst(wireName: r'published')
  static const FeePolicyVersionReadResponseDtoStatusEnum published =
      _$feePolicyVersionReadResponseDtoStatusEnum_published;

  static Serializer<FeePolicyVersionReadResponseDtoStatusEnum> get serializer =>
      _$feePolicyVersionReadResponseDtoStatusEnumSerializer;

  const FeePolicyVersionReadResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<FeePolicyVersionReadResponseDtoStatusEnum> get values =>
      _$feePolicyVersionReadResponseDtoStatusEnumValues;
  static FeePolicyVersionReadResponseDtoStatusEnum valueOf(String name) =>
      _$feePolicyVersionReadResponseDtoStatusEnumValueOf(name);
}

class FeePolicyVersionReadResponseDtoDueRuleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'day_of_month')
  static const FeePolicyVersionReadResponseDtoDueRuleEnum dayOfMonth =
      _$feePolicyVersionReadResponseDtoDueRuleEnum_dayOfMonth;
  @BuiltValueEnumConst(wireName: r'days_after_issue')
  static const FeePolicyVersionReadResponseDtoDueRuleEnum daysAfterIssue =
      _$feePolicyVersionReadResponseDtoDueRuleEnum_daysAfterIssue;

  static Serializer<FeePolicyVersionReadResponseDtoDueRuleEnum>
      get serializer => _$feePolicyVersionReadResponseDtoDueRuleEnumSerializer;

  const FeePolicyVersionReadResponseDtoDueRuleEnum._(String name) : super(name);

  static BuiltSet<FeePolicyVersionReadResponseDtoDueRuleEnum> get values =>
      _$feePolicyVersionReadResponseDtoDueRuleEnumValues;
  static FeePolicyVersionReadResponseDtoDueRuleEnum valueOf(String name) =>
      _$feePolicyVersionReadResponseDtoDueRuleEnumValueOf(name);
}
