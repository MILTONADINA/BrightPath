//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_fee_item_supersede_dto.g.dart';

/// FinanceFeeItemSupersedeDto
///
/// Properties:
/// * [name]
/// * [category]
/// * [amount]
/// * [dueRule]
/// * [dueOffset] - Day of month (1..31) or days after issue (1..366)
/// * [intentId] - Client intent id (ZERO_OR_ONE)
/// * [expectedVersion] - Version the caller last read
/// * [currency] - Must equal the current version currency
/// * [organizationId] - Must equal the current version school
/// * [cohortGradeLevelId] - Must equal the current version cohort
@BuiltValue()
abstract class FinanceFeeItemSupersedeDto
    implements
        Built<FinanceFeeItemSupersedeDto, FinanceFeeItemSupersedeDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'category')
  String get category;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'due_rule')
  FinanceFeeItemSupersedeDtoDueRuleEnum get dueRule;
  // enum dueRuleEnum {  day_of_month,  days_after_issue,  };

  /// Day of month (1..31) or days after issue (1..366)
  @BuiltValueField(wireName: r'due_offset')
  num get dueOffset;

  /// Client intent id (ZERO_OR_ONE)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version the caller last read
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Must equal the current version currency
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Must equal the current version school
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Must equal the current version cohort
  @BuiltValueField(wireName: r'cohort_grade_level_id')
  String get cohortGradeLevelId;

  FinanceFeeItemSupersedeDto._();

  factory FinanceFeeItemSupersedeDto([
    void updates(FinanceFeeItemSupersedeDtoBuilder b),
  ]) = _$FinanceFeeItemSupersedeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceFeeItemSupersedeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceFeeItemSupersedeDto> get serializer =>
      _$FinanceFeeItemSupersedeDtoSerializer();
}

class _$FinanceFeeItemSupersedeDtoSerializer
    implements PrimitiveSerializer<FinanceFeeItemSupersedeDto> {
  @override
  final Iterable<Type> types = const [
    FinanceFeeItemSupersedeDto,
    _$FinanceFeeItemSupersedeDto,
  ];

  @override
  final String wireName = r'FinanceFeeItemSupersedeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceFeeItemSupersedeDto object, {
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
      specifiedType: const FullType(FinanceFeeItemSupersedeDtoDueRuleEnum),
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
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_grade_level_id';
    yield serializers.serialize(
      object.cohortGradeLevelId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceFeeItemSupersedeDto object, {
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
    required FinanceFeeItemSupersedeDtoBuilder result,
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
                      FinanceFeeItemSupersedeDtoDueRuleEnum,
                    ),
                  )
                  as FinanceFeeItemSupersedeDtoDueRuleEnum;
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceFeeItemSupersedeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceFeeItemSupersedeDtoBuilder();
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

class FinanceFeeItemSupersedeDtoDueRuleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'day_of_month')
  static const FinanceFeeItemSupersedeDtoDueRuleEnum dayOfMonth =
      _$financeFeeItemSupersedeDtoDueRuleEnum_dayOfMonth;
  @BuiltValueEnumConst(wireName: r'days_after_issue')
  static const FinanceFeeItemSupersedeDtoDueRuleEnum daysAfterIssue =
      _$financeFeeItemSupersedeDtoDueRuleEnum_daysAfterIssue;

  static Serializer<FinanceFeeItemSupersedeDtoDueRuleEnum> get serializer =>
      _$financeFeeItemSupersedeDtoDueRuleEnumSerializer;

  const FinanceFeeItemSupersedeDtoDueRuleEnum._(String name) : super(name);

  static BuiltSet<FinanceFeeItemSupersedeDtoDueRuleEnum> get values =>
      _$financeFeeItemSupersedeDtoDueRuleEnumValues;
  static FinanceFeeItemSupersedeDtoDueRuleEnum valueOf(String name) =>
      _$financeFeeItemSupersedeDtoDueRuleEnumValueOf(name);
}
