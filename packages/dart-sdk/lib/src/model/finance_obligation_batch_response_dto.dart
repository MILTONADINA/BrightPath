//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_obligation_outcome_counts_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_obligation_batch_response_dto.g.dart';

/// FinanceObligationBatchResponseDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [feePolicyVersionId]
/// * [academicYearId]
/// * [termId]
/// * [currency]
/// * [issueDate]
/// * [dueDate]
/// * [itemCount]
/// * [status]
/// * [counts]
/// * [settled] - Always false: issuing an obligation never settles it
@BuiltValue()
abstract class FinanceObligationBatchResponseDto
    implements
        Built<
          FinanceObligationBatchResponseDto,
          FinanceObligationBatchResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'fee_policy_version_id')
  String get feePolicyVersionId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'issue_date')
  Date get issueDate;

  @BuiltValueField(wireName: r'due_date')
  Date get dueDate;

  @BuiltValueField(wireName: r'item_count')
  num get itemCount;

  @BuiltValueField(wireName: r'status')
  FinanceObligationBatchResponseDtoStatusEnum get status;
  // enum statusEnum {  running,  completed,  };

  @BuiltValueField(wireName: r'counts')
  FinanceObligationOutcomeCountsDto get counts;

  /// Always false: issuing an obligation never settles it
  @BuiltValueField(wireName: r'settled')
  bool get settled;

  FinanceObligationBatchResponseDto._();

  factory FinanceObligationBatchResponseDto([
    void updates(FinanceObligationBatchResponseDtoBuilder b),
  ]) = _$FinanceObligationBatchResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceObligationBatchResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceObligationBatchResponseDto> get serializer =>
      _$FinanceObligationBatchResponseDtoSerializer();
}

class _$FinanceObligationBatchResponseDtoSerializer
    implements PrimitiveSerializer<FinanceObligationBatchResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceObligationBatchResponseDto,
    _$FinanceObligationBatchResponseDto,
  ];

  @override
  final String wireName = r'FinanceObligationBatchResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceObligationBatchResponseDto object, {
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
    yield r'fee_policy_version_id';
    yield serializers.serialize(
      object.feePolicyVersionId,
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
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'issue_date';
    yield serializers.serialize(
      object.issueDate,
      specifiedType: const FullType(Date),
    );
    yield r'due_date';
    yield serializers.serialize(
      object.dueDate,
      specifiedType: const FullType(Date),
    );
    yield r'item_count';
    yield serializers.serialize(
      object.itemCount,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        FinanceObligationBatchResponseDtoStatusEnum,
      ),
    );
    yield r'counts';
    yield serializers.serialize(
      object.counts,
      specifiedType: const FullType(FinanceObligationOutcomeCountsDto),
    );
    yield r'settled';
    yield serializers.serialize(
      object.settled,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceObligationBatchResponseDto object, {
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
    required FinanceObligationBatchResponseDtoBuilder result,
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
        case r'fee_policy_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.feePolicyVersionId = valueDes;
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
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'issue_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.issueDate = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.dueDate = valueDes;
          break;
        case r'item_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.itemCount = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceObligationBatchResponseDtoStatusEnum,
                    ),
                  )
                  as FinanceObligationBatchResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'counts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceObligationOutcomeCountsDto,
                    ),
                  )
                  as FinanceObligationOutcomeCountsDto;
          result.counts.replace(valueDes);
          break;
        case r'settled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.settled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceObligationBatchResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceObligationBatchResponseDtoBuilder();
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

class FinanceObligationBatchResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'running')
  static const FinanceObligationBatchResponseDtoStatusEnum running =
      _$financeObligationBatchResponseDtoStatusEnum_running;
  @BuiltValueEnumConst(wireName: r'completed')
  static const FinanceObligationBatchResponseDtoStatusEnum completed =
      _$financeObligationBatchResponseDtoStatusEnum_completed;

  static Serializer<FinanceObligationBatchResponseDtoStatusEnum>
  get serializer => _$financeObligationBatchResponseDtoStatusEnumSerializer;

  const FinanceObligationBatchResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<FinanceObligationBatchResponseDtoStatusEnum> get values =>
      _$financeObligationBatchResponseDtoStatusEnumValues;
  static FinanceObligationBatchResponseDtoStatusEnum valueOf(String name) =>
      _$financeObligationBatchResponseDtoStatusEnumValueOf(name);
}
