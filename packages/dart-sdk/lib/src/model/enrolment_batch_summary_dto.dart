//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/feature96_learner_batch_counts_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrolment_batch_summary_dto.g.dart';

/// EnrolmentBatchSummaryDto
///
/// Properties:
/// * [batchId]
/// * [intentId]
/// * [organizationId]
/// * [state]
/// * [totalItems]
/// * [nextItemIndex] - First item index not yet terminal
/// * [counts]
/// * [contractVersion]
/// * [operation]
/// * [cohortVersionId]
/// * [effectiveFrom]
@BuiltValue()
abstract class EnrolmentBatchSummaryDto
    implements
        Built<EnrolmentBatchSummaryDto, EnrolmentBatchSummaryDtoBuilder> {
  @BuiltValueField(wireName: r'batch_id')
  String get batchId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'state')
  EnrolmentBatchSummaryDtoStateEnum get state;
  // enum stateEnum {  validated,  processing,  committed,  completed_with_failures,  cancelled,  };

  @BuiltValueField(wireName: r'total_items')
  num get totalItems;

  /// First item index not yet terminal
  @BuiltValueField(wireName: r'next_item_index')
  num get nextItemIndex;

  @BuiltValueField(wireName: r'counts')
  Feature96LearnerBatchCountsDto get counts;

  @BuiltValueField(wireName: r'contract_version')
  num get contractVersion;

  @BuiltValueField(wireName: r'operation')
  EnrolmentBatchSummaryDtoOperationEnum get operation;
  // enum operationEnum {  enrolment,  };

  @BuiltValueField(wireName: r'cohort_version_id')
  String get cohortVersionId;

  @BuiltValueField(wireName: r'effective_from')
  Date get effectiveFrom;

  EnrolmentBatchSummaryDto._();

  factory EnrolmentBatchSummaryDto([
    void updates(EnrolmentBatchSummaryDtoBuilder b),
  ]) = _$EnrolmentBatchSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrolmentBatchSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolmentBatchSummaryDto> get serializer =>
      _$EnrolmentBatchSummaryDtoSerializer();
}

class _$EnrolmentBatchSummaryDtoSerializer
    implements PrimitiveSerializer<EnrolmentBatchSummaryDto> {
  @override
  final Iterable<Type> types = const [
    EnrolmentBatchSummaryDto,
    _$EnrolmentBatchSummaryDto,
  ];

  @override
  final String wireName = r'EnrolmentBatchSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolmentBatchSummaryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'batch_id';
    yield serializers.serialize(
      object.batchId,
      specifiedType: const FullType(String),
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
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(EnrolmentBatchSummaryDtoStateEnum),
    );
    yield r'total_items';
    yield serializers.serialize(
      object.totalItems,
      specifiedType: const FullType(num),
    );
    yield r'next_item_index';
    yield serializers.serialize(
      object.nextItemIndex,
      specifiedType: const FullType(num),
    );
    yield r'counts';
    yield serializers.serialize(
      object.counts,
      specifiedType: const FullType(Feature96LearnerBatchCountsDto),
    );
    yield r'contract_version';
    yield serializers.serialize(
      object.contractVersion,
      specifiedType: const FullType(num),
    );
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(EnrolmentBatchSummaryDtoOperationEnum),
    );
    yield r'cohort_version_id';
    yield serializers.serialize(
      object.cohortVersionId,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(Date),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrolmentBatchSummaryDto object, {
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
    required EnrolmentBatchSummaryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'batch_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.batchId = valueDes;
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EnrolmentBatchSummaryDtoStateEnum,
                    ),
                  )
                  as EnrolmentBatchSummaryDtoStateEnum;
          result.state = valueDes;
          break;
        case r'total_items':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalItems = valueDes;
          break;
        case r'next_item_index':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.nextItemIndex = valueDes;
          break;
        case r'counts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      Feature96LearnerBatchCountsDto,
                    ),
                  )
                  as Feature96LearnerBatchCountsDto;
          result.counts.replace(valueDes);
          break;
        case r'contract_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.contractVersion = valueDes;
          break;
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EnrolmentBatchSummaryDtoOperationEnum,
                    ),
                  )
                  as EnrolmentBatchSummaryDtoOperationEnum;
          result.operation = valueDes;
          break;
        case r'cohort_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortVersionId = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.effectiveFrom = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrolmentBatchSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrolmentBatchSummaryDtoBuilder();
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

class EnrolmentBatchSummaryDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'validated')
  static const EnrolmentBatchSummaryDtoStateEnum validated =
      _$enrolmentBatchSummaryDtoStateEnum_validated;
  @BuiltValueEnumConst(wireName: r'processing')
  static const EnrolmentBatchSummaryDtoStateEnum processing =
      _$enrolmentBatchSummaryDtoStateEnum_processing;
  @BuiltValueEnumConst(wireName: r'committed')
  static const EnrolmentBatchSummaryDtoStateEnum committed =
      _$enrolmentBatchSummaryDtoStateEnum_committed;
  @BuiltValueEnumConst(wireName: r'completed_with_failures')
  static const EnrolmentBatchSummaryDtoStateEnum completedWithFailures =
      _$enrolmentBatchSummaryDtoStateEnum_completedWithFailures;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const EnrolmentBatchSummaryDtoStateEnum cancelled =
      _$enrolmentBatchSummaryDtoStateEnum_cancelled;

  static Serializer<EnrolmentBatchSummaryDtoStateEnum> get serializer =>
      _$enrolmentBatchSummaryDtoStateEnumSerializer;

  const EnrolmentBatchSummaryDtoStateEnum._(String name) : super(name);

  static BuiltSet<EnrolmentBatchSummaryDtoStateEnum> get values =>
      _$enrolmentBatchSummaryDtoStateEnumValues;
  static EnrolmentBatchSummaryDtoStateEnum valueOf(String name) =>
      _$enrolmentBatchSummaryDtoStateEnumValueOf(name);
}

class EnrolmentBatchSummaryDtoOperationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'enrolment')
  static const EnrolmentBatchSummaryDtoOperationEnum enrolment =
      _$enrolmentBatchSummaryDtoOperationEnum_enrolment;

  static Serializer<EnrolmentBatchSummaryDtoOperationEnum> get serializer =>
      _$enrolmentBatchSummaryDtoOperationEnumSerializer;

  const EnrolmentBatchSummaryDtoOperationEnum._(String name) : super(name);

  static BuiltSet<EnrolmentBatchSummaryDtoOperationEnum> get values =>
      _$enrolmentBatchSummaryDtoOperationEnumValues;
  static EnrolmentBatchSummaryDtoOperationEnum valueOf(String name) =>
      _$enrolmentBatchSummaryDtoOperationEnumValueOf(name);
}
