//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/learner_membership_batch_counts_dto.dart';
import 'package:brightpath_api/src/model/learner_membership_batch_item_result_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_membership_batch_result_dto.g.dart';

/// LearnerMembershipBatchResultDto
///
/// Properties:
/// * [id]
/// * [status]
/// * [items]
/// * [counts]
/// * [invoicesCreated] - Always 0: a new-period invoice is a separate finance command, never a batch side effect
@BuiltValue()
abstract class LearnerMembershipBatchResultDto
    implements
        Built<
          LearnerMembershipBatchResultDto,
          LearnerMembershipBatchResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'status')
  LearnerMembershipBatchResultDtoStatusEnum get status;
  // enum statusEnum {  interrupted,  completed,  completed_with_failures,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<LearnerMembershipBatchItemResultDto> get items;

  @BuiltValueField(wireName: r'counts')
  LearnerMembershipBatchCountsDto get counts;

  /// Always 0: a new-period invoice is a separate finance command, never a batch side effect
  @BuiltValueField(wireName: r'invoices_created')
  LearnerMembershipBatchResultDtoInvoicesCreatedEnum get invoicesCreated;
  // enum invoicesCreatedEnum {  0,  };

  LearnerMembershipBatchResultDto._();

  factory LearnerMembershipBatchResultDto([
    void updates(LearnerMembershipBatchResultDtoBuilder b),
  ]) = _$LearnerMembershipBatchResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerMembershipBatchResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerMembershipBatchResultDto> get serializer =>
      _$LearnerMembershipBatchResultDtoSerializer();
}

class _$LearnerMembershipBatchResultDtoSerializer
    implements PrimitiveSerializer<LearnerMembershipBatchResultDto> {
  @override
  final Iterable<Type> types = const [
    LearnerMembershipBatchResultDto,
    _$LearnerMembershipBatchResultDto,
  ];

  @override
  final String wireName = r'LearnerMembershipBatchResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerMembershipBatchResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LearnerMembershipBatchResultDtoStatusEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(LearnerMembershipBatchItemResultDto),
      ]),
    );
    yield r'counts';
    yield serializers.serialize(
      object.counts,
      specifiedType: const FullType(LearnerMembershipBatchCountsDto),
    );
    yield r'invoices_created';
    yield serializers.serialize(
      object.invoicesCreated,
      specifiedType: const FullType(
        LearnerMembershipBatchResultDtoInvoicesCreatedEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerMembershipBatchResultDto object, {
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
    required LearnerMembershipBatchResultDtoBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipBatchResultDtoStatusEnum,
                    ),
                  )
                  as LearnerMembershipBatchResultDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LearnerMembershipBatchItemResultDto),
                    ]),
                  )
                  as BuiltList<LearnerMembershipBatchItemResultDto>;
          result.items.replace(valueDes);
          break;
        case r'counts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipBatchCountsDto,
                    ),
                  )
                  as LearnerMembershipBatchCountsDto;
          result.counts.replace(valueDes);
          break;
        case r'invoices_created':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LearnerMembershipBatchResultDtoInvoicesCreatedEnum,
                    ),
                  )
                  as LearnerMembershipBatchResultDtoInvoicesCreatedEnum;
          result.invoicesCreated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerMembershipBatchResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerMembershipBatchResultDtoBuilder();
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

class LearnerMembershipBatchResultDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'interrupted')
  static const LearnerMembershipBatchResultDtoStatusEnum interrupted =
      _$learnerMembershipBatchResultDtoStatusEnum_interrupted;
  @BuiltValueEnumConst(wireName: r'completed')
  static const LearnerMembershipBatchResultDtoStatusEnum completed =
      _$learnerMembershipBatchResultDtoStatusEnum_completed;
  @BuiltValueEnumConst(wireName: r'completed_with_failures')
  static const LearnerMembershipBatchResultDtoStatusEnum completedWithFailures =
      _$learnerMembershipBatchResultDtoStatusEnum_completedWithFailures;

  static Serializer<LearnerMembershipBatchResultDtoStatusEnum> get serializer =>
      _$learnerMembershipBatchResultDtoStatusEnumSerializer;

  const LearnerMembershipBatchResultDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LearnerMembershipBatchResultDtoStatusEnum> get values =>
      _$learnerMembershipBatchResultDtoStatusEnumValues;
  static LearnerMembershipBatchResultDtoStatusEnum valueOf(String name) =>
      _$learnerMembershipBatchResultDtoStatusEnumValueOf(name);
}

class LearnerMembershipBatchResultDtoInvoicesCreatedEnum extends EnumClass {
  /// Always 0: a new-period invoice is a separate finance command, never a batch side effect
  @BuiltValueEnumConst(wireName: r'0')
  static const LearnerMembershipBatchResultDtoInvoicesCreatedEnum n0 =
      _$learnerMembershipBatchResultDtoInvoicesCreatedEnum_n0;

  static Serializer<LearnerMembershipBatchResultDtoInvoicesCreatedEnum>
  get serializer =>
      _$learnerMembershipBatchResultDtoInvoicesCreatedEnumSerializer;

  const LearnerMembershipBatchResultDtoInvoicesCreatedEnum._(String name)
    : super(name);

  static BuiltSet<LearnerMembershipBatchResultDtoInvoicesCreatedEnum>
  get values => _$learnerMembershipBatchResultDtoInvoicesCreatedEnumValues;
  static LearnerMembershipBatchResultDtoInvoicesCreatedEnum valueOf(
    String name,
  ) => _$learnerMembershipBatchResultDtoInvoicesCreatedEnumValueOf(name);
}
