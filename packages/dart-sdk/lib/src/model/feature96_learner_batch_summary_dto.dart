//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/feature96_learner_batch_counts_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_learner_batch_summary_dto.g.dart';

/// Feature96LearnerBatchSummaryDto
///
/// Properties:
/// * [batchId]
/// * [intentId]
/// * [organizationId]
/// * [academicYearId]
/// * [state]
/// * [totalItems]
/// * [nextItemIndex] - First item index not yet terminal
/// * [counts]
/// * [contractVersion]
@BuiltValue()
abstract class Feature96LearnerBatchSummaryDto
    implements
        Built<
          Feature96LearnerBatchSummaryDto,
          Feature96LearnerBatchSummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'batch_id')
  String get batchId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'state')
  Feature96LearnerBatchSummaryDtoStateEnum get state;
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

  Feature96LearnerBatchSummaryDto._();

  factory Feature96LearnerBatchSummaryDto([
    void updates(Feature96LearnerBatchSummaryDtoBuilder b),
  ]) = _$Feature96LearnerBatchSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96LearnerBatchSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96LearnerBatchSummaryDto> get serializer =>
      _$Feature96LearnerBatchSummaryDtoSerializer();
}

class _$Feature96LearnerBatchSummaryDtoSerializer
    implements PrimitiveSerializer<Feature96LearnerBatchSummaryDto> {
  @override
  final Iterable<Type> types = const [
    Feature96LearnerBatchSummaryDto,
    _$Feature96LearnerBatchSummaryDto,
  ];

  @override
  final String wireName = r'Feature96LearnerBatchSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96LearnerBatchSummaryDto object, {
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
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(Feature96LearnerBatchSummaryDtoStateEnum),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature96LearnerBatchSummaryDto object, {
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
    required Feature96LearnerBatchSummaryDtoBuilder result,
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
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      Feature96LearnerBatchSummaryDtoStateEnum,
                    ),
                  )
                  as Feature96LearnerBatchSummaryDtoStateEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Feature96LearnerBatchSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96LearnerBatchSummaryDtoBuilder();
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

class Feature96LearnerBatchSummaryDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'validated')
  static const Feature96LearnerBatchSummaryDtoStateEnum validated =
      _$feature96LearnerBatchSummaryDtoStateEnum_validated;
  @BuiltValueEnumConst(wireName: r'processing')
  static const Feature96LearnerBatchSummaryDtoStateEnum processing =
      _$feature96LearnerBatchSummaryDtoStateEnum_processing;
  @BuiltValueEnumConst(wireName: r'committed')
  static const Feature96LearnerBatchSummaryDtoStateEnum committed =
      _$feature96LearnerBatchSummaryDtoStateEnum_committed;
  @BuiltValueEnumConst(wireName: r'completed_with_failures')
  static const Feature96LearnerBatchSummaryDtoStateEnum completedWithFailures =
      _$feature96LearnerBatchSummaryDtoStateEnum_completedWithFailures;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const Feature96LearnerBatchSummaryDtoStateEnum cancelled =
      _$feature96LearnerBatchSummaryDtoStateEnum_cancelled;

  static Serializer<Feature96LearnerBatchSummaryDtoStateEnum> get serializer =>
      _$feature96LearnerBatchSummaryDtoStateEnumSerializer;

  const Feature96LearnerBatchSummaryDtoStateEnum._(String name) : super(name);

  static BuiltSet<Feature96LearnerBatchSummaryDtoStateEnum> get values =>
      _$feature96LearnerBatchSummaryDtoStateEnumValues;
  static Feature96LearnerBatchSummaryDtoStateEnum valueOf(String name) =>
      _$feature96LearnerBatchSummaryDtoStateEnumValueOf(name);
}
