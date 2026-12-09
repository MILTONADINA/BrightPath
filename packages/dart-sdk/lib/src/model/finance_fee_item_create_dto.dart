//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_fee_item_create_dto.g.dart';

/// FinanceFeeItemCreateDto
///
/// Properties:
/// * [name]
/// * [category]
/// * [amount]
/// * [dueRule]
/// * [dueOffset] - Day of month (1..31) or days after issue (1..366)
/// * [intentId] - Client intent id (ZERO_OR_ONE)
/// * [organizationId] - ADR-006 leaf school
/// * [academicYearId]
/// * [termId] - Omit for a year-wide item
/// * [cohortGradeLevelId] - Cohort grade level; required, never all students by default
/// * [currency]
@BuiltValue()
abstract class FinanceFeeItemCreateDto
    implements Built<FinanceFeeItemCreateDto, FinanceFeeItemCreateDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'category')
  String get category;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'due_rule')
  FinanceFeeItemCreateDtoDueRuleEnum get dueRule;
  // enum dueRuleEnum {  day_of_month,  days_after_issue,  };

  /// Day of month (1..31) or days after issue (1..366)
  @BuiltValueField(wireName: r'due_offset')
  num get dueOffset;

  /// Client intent id (ZERO_OR_ONE)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// ADR-006 leaf school
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  /// Omit for a year-wide item
  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  /// Cohort grade level; required, never all students by default
  @BuiltValueField(wireName: r'cohort_grade_level_id')
  String get cohortGradeLevelId;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  FinanceFeeItemCreateDto._();

  factory FinanceFeeItemCreateDto([
    void updates(FinanceFeeItemCreateDtoBuilder b),
  ]) = _$FinanceFeeItemCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceFeeItemCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceFeeItemCreateDto> get serializer =>
      _$FinanceFeeItemCreateDtoSerializer();
}

class _$FinanceFeeItemCreateDtoSerializer
    implements PrimitiveSerializer<FinanceFeeItemCreateDto> {
  @override
  final Iterable<Type> types = const [
    FinanceFeeItemCreateDto,
    _$FinanceFeeItemCreateDto,
  ];

  @override
  final String wireName = r'FinanceFeeItemCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceFeeItemCreateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'due_rule';
    yield serializers.serialize(
      object.dueRule,
      specifiedType: const FullType(FinanceFeeItemCreateDtoDueRuleEnum),
    );
    yield r'due_offset';
    yield serializers.serialize(
      object.dueOffset,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    if (object.termId != null) {
      yield r'term_id';
      yield serializers.serialize(
        object.termId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'cohort_grade_level_id';
    yield serializers.serialize(
      object.cohortGradeLevelId,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceFeeItemCreateDto object, {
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
    required FinanceFeeItemCreateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'due_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceFeeItemCreateDtoDueRuleEnum,
                    ),
                  )
                  as FinanceFeeItemCreateDtoDueRuleEnum;
          result.dueRule = valueDes;
          break;
        case r'due_offset':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.dueOffset = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'term_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.termId = valueDes;
          break;
        case r'cohort_grade_level_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortGradeLevelId = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceFeeItemCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceFeeItemCreateDtoBuilder();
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

class FinanceFeeItemCreateDtoDueRuleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'day_of_month')
  static const FinanceFeeItemCreateDtoDueRuleEnum dayOfMonth =
      _$financeFeeItemCreateDtoDueRuleEnum_dayOfMonth;
  @BuiltValueEnumConst(wireName: r'days_after_issue')
  static const FinanceFeeItemCreateDtoDueRuleEnum daysAfterIssue =
      _$financeFeeItemCreateDtoDueRuleEnum_daysAfterIssue;

  static Serializer<FinanceFeeItemCreateDtoDueRuleEnum> get serializer =>
      _$financeFeeItemCreateDtoDueRuleEnumSerializer;

  const FinanceFeeItemCreateDtoDueRuleEnum._(String name) : super(name);

  static BuiltSet<FinanceFeeItemCreateDtoDueRuleEnum> get values =>
      _$financeFeeItemCreateDtoDueRuleEnumValues;
  static FinanceFeeItemCreateDtoDueRuleEnum valueOf(String name) =>
      _$financeFeeItemCreateDtoDueRuleEnumValueOf(name);
}
