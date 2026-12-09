//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_fee_item_response_dto.g.dart';

/// FinanceFeeItemResponseDto
///
/// Properties:
/// * [id]
/// * [itemKey]
/// * [version]
/// * [status]
/// * [supersedesId]
/// * [organizationId]
/// * [academicYearId]
/// * [termId]
/// * [cohortGradeLevelId]
/// * [name]
/// * [category]
/// * [amount]
/// * [currency]
/// * [dueRule]
/// * [dueOffset]
@BuiltValue()
abstract class FinanceFeeItemResponseDto
    implements
        Built<FinanceFeeItemResponseDto, FinanceFeeItemResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'item_key')
  String get itemKey;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'status')
  FinanceFeeItemResponseDtoStatusEnum get status;
  // enum statusEnum {  current,  superseded,  };

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  @BuiltValueField(wireName: r'cohort_grade_level_id')
  String get cohortGradeLevelId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'category')
  String get category;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'due_rule')
  FinanceFeeItemResponseDtoDueRuleEnum get dueRule;
  // enum dueRuleEnum {  day_of_month,  days_after_issue,  };

  @BuiltValueField(wireName: r'due_offset')
  num get dueOffset;

  FinanceFeeItemResponseDto._();

  factory FinanceFeeItemResponseDto([
    void updates(FinanceFeeItemResponseDtoBuilder b),
  ]) = _$FinanceFeeItemResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceFeeItemResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceFeeItemResponseDto> get serializer =>
      _$FinanceFeeItemResponseDtoSerializer();
}

class _$FinanceFeeItemResponseDtoSerializer
    implements PrimitiveSerializer<FinanceFeeItemResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceFeeItemResponseDto,
    _$FinanceFeeItemResponseDto,
  ];

  @override
  final String wireName = r'FinanceFeeItemResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceFeeItemResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'item_key';
    yield serializers.serialize(
      object.itemKey,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(FinanceFeeItemResponseDtoStatusEnum),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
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
    yield r'term_id';
    yield object.termId == null
        ? null
        : serializers.serialize(
            object.termId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'cohort_grade_level_id';
    yield serializers.serialize(
      object.cohortGradeLevelId,
      specifiedType: const FullType(String),
    );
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
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'due_rule';
    yield serializers.serialize(
      object.dueRule,
      specifiedType: const FullType(FinanceFeeItemResponseDtoDueRuleEnum),
    );
    yield r'due_offset';
    yield serializers.serialize(
      object.dueOffset,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceFeeItemResponseDto object, {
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
    required FinanceFeeItemResponseDtoBuilder result,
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
        case r'item_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemKey = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceFeeItemResponseDtoStatusEnum,
                    ),
                  )
                  as FinanceFeeItemResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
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
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'due_rule':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceFeeItemResponseDtoDueRuleEnum,
                    ),
                  )
                  as FinanceFeeItemResponseDtoDueRuleEnum;
          result.dueRule = valueDes;
          break;
        case r'due_offset':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.dueOffset = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceFeeItemResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceFeeItemResponseDtoBuilder();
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

class FinanceFeeItemResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'current')
  static const FinanceFeeItemResponseDtoStatusEnum current =
      _$financeFeeItemResponseDtoStatusEnum_current;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const FinanceFeeItemResponseDtoStatusEnum superseded =
      _$financeFeeItemResponseDtoStatusEnum_superseded;

  static Serializer<FinanceFeeItemResponseDtoStatusEnum> get serializer =>
      _$financeFeeItemResponseDtoStatusEnumSerializer;

  const FinanceFeeItemResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<FinanceFeeItemResponseDtoStatusEnum> get values =>
      _$financeFeeItemResponseDtoStatusEnumValues;
  static FinanceFeeItemResponseDtoStatusEnum valueOf(String name) =>
      _$financeFeeItemResponseDtoStatusEnumValueOf(name);
}

class FinanceFeeItemResponseDtoDueRuleEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'day_of_month')
  static const FinanceFeeItemResponseDtoDueRuleEnum dayOfMonth =
      _$financeFeeItemResponseDtoDueRuleEnum_dayOfMonth;
  @BuiltValueEnumConst(wireName: r'days_after_issue')
  static const FinanceFeeItemResponseDtoDueRuleEnum daysAfterIssue =
      _$financeFeeItemResponseDtoDueRuleEnum_daysAfterIssue;

  static Serializer<FinanceFeeItemResponseDtoDueRuleEnum> get serializer =>
      _$financeFeeItemResponseDtoDueRuleEnumSerializer;

  const FinanceFeeItemResponseDtoDueRuleEnum._(String name) : super(name);

  static BuiltSet<FinanceFeeItemResponseDtoDueRuleEnum> get values =>
      _$financeFeeItemResponseDtoDueRuleEnumValues;
  static FinanceFeeItemResponseDtoDueRuleEnum valueOf(String name) =>
      _$financeFeeItemResponseDtoDueRuleEnumValueOf(name);
}
