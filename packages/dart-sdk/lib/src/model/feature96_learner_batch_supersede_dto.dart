//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_learner_batch_supersede_dto.g.dart';

/// Feature96LearnerBatchSupersedeDto
///
/// Properties:
/// * [intentId] - Intent id of this supersession
/// * [kind]
/// * [reasonClass]
/// * [outcome]
@BuiltValue()
abstract class Feature96LearnerBatchSupersedeDto
    implements
        Built<
          Feature96LearnerBatchSupersedeDto,
          Feature96LearnerBatchSupersedeDtoBuilder
        > {
  /// Intent id of this supersession
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  Feature96LearnerBatchSupersedeDtoKindEnum get kind;
  // enum kindEnum {  correction,  exception,  appeal,  };

  @BuiltValueField(wireName: r'reason_class')
  Feature96LearnerBatchSupersedeDtoReasonClassEnum get reasonClass;
  // enum reasonClassEnum {  wrong_learner,  wrong_target,  data_entry_error,  policy_exception,  appeal_decision,  };

  @BuiltValueField(wireName: r'outcome')
  Feature96LearnerBatchSupersedeDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  withdrawn,  resubmission_required,  upheld,  };

  Feature96LearnerBatchSupersedeDto._();

  factory Feature96LearnerBatchSupersedeDto([
    void updates(Feature96LearnerBatchSupersedeDtoBuilder b),
  ]) = _$Feature96LearnerBatchSupersedeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96LearnerBatchSupersedeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96LearnerBatchSupersedeDto> get serializer =>
      _$Feature96LearnerBatchSupersedeDtoSerializer();
}

class _$Feature96LearnerBatchSupersedeDtoSerializer
    implements PrimitiveSerializer<Feature96LearnerBatchSupersedeDto> {
  @override
  final Iterable<Type> types = const [
    Feature96LearnerBatchSupersedeDto,
    _$Feature96LearnerBatchSupersedeDto,
  ];

  @override
  final String wireName = r'Feature96LearnerBatchSupersedeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96LearnerBatchSupersedeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(Feature96LearnerBatchSupersedeDtoKindEnum),
    );
    yield r'reason_class';
    yield serializers.serialize(
      object.reasonClass,
      specifiedType: const FullType(
        Feature96LearnerBatchSupersedeDtoReasonClassEnum,
      ),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        Feature96LearnerBatchSupersedeDtoOutcomeEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature96LearnerBatchSupersedeDto object, {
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
    required Feature96LearnerBatchSupersedeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      Feature96LearnerBatchSupersedeDtoKindEnum,
                    ),
                  )
                  as Feature96LearnerBatchSupersedeDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'reason_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      Feature96LearnerBatchSupersedeDtoReasonClassEnum,
                    ),
                  )
                  as Feature96LearnerBatchSupersedeDtoReasonClassEnum;
          result.reasonClass = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      Feature96LearnerBatchSupersedeDtoOutcomeEnum,
                    ),
                  )
                  as Feature96LearnerBatchSupersedeDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Feature96LearnerBatchSupersedeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96LearnerBatchSupersedeDtoBuilder();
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

class Feature96LearnerBatchSupersedeDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'correction')
  static const Feature96LearnerBatchSupersedeDtoKindEnum correction =
      _$feature96LearnerBatchSupersedeDtoKindEnum_correction;
  @BuiltValueEnumConst(wireName: r'exception')
  static const Feature96LearnerBatchSupersedeDtoKindEnum exception =
      _$feature96LearnerBatchSupersedeDtoKindEnum_exception;
  @BuiltValueEnumConst(wireName: r'appeal')
  static const Feature96LearnerBatchSupersedeDtoKindEnum appeal =
      _$feature96LearnerBatchSupersedeDtoKindEnum_appeal;

  static Serializer<Feature96LearnerBatchSupersedeDtoKindEnum> get serializer =>
      _$feature96LearnerBatchSupersedeDtoKindEnumSerializer;

  const Feature96LearnerBatchSupersedeDtoKindEnum._(String name) : super(name);

  static BuiltSet<Feature96LearnerBatchSupersedeDtoKindEnum> get values =>
      _$feature96LearnerBatchSupersedeDtoKindEnumValues;
  static Feature96LearnerBatchSupersedeDtoKindEnum valueOf(String name) =>
      _$feature96LearnerBatchSupersedeDtoKindEnumValueOf(name);
}

class Feature96LearnerBatchSupersedeDtoReasonClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'wrong_learner')
  static const Feature96LearnerBatchSupersedeDtoReasonClassEnum wrongLearner =
      _$feature96LearnerBatchSupersedeDtoReasonClassEnum_wrongLearner;
  @BuiltValueEnumConst(wireName: r'wrong_target')
  static const Feature96LearnerBatchSupersedeDtoReasonClassEnum wrongTarget =
      _$feature96LearnerBatchSupersedeDtoReasonClassEnum_wrongTarget;
  @BuiltValueEnumConst(wireName: r'data_entry_error')
  static const Feature96LearnerBatchSupersedeDtoReasonClassEnum dataEntryError =
      _$feature96LearnerBatchSupersedeDtoReasonClassEnum_dataEntryError;
  @BuiltValueEnumConst(wireName: r'policy_exception')
  static const Feature96LearnerBatchSupersedeDtoReasonClassEnum
  policyException =
      _$feature96LearnerBatchSupersedeDtoReasonClassEnum_policyException;
  @BuiltValueEnumConst(wireName: r'appeal_decision')
  static const Feature96LearnerBatchSupersedeDtoReasonClassEnum appealDecision =
      _$feature96LearnerBatchSupersedeDtoReasonClassEnum_appealDecision;

  static Serializer<Feature96LearnerBatchSupersedeDtoReasonClassEnum>
  get serializer =>
      _$feature96LearnerBatchSupersedeDtoReasonClassEnumSerializer;

  const Feature96LearnerBatchSupersedeDtoReasonClassEnum._(String name)
    : super(name);

  static BuiltSet<Feature96LearnerBatchSupersedeDtoReasonClassEnum>
  get values => _$feature96LearnerBatchSupersedeDtoReasonClassEnumValues;
  static Feature96LearnerBatchSupersedeDtoReasonClassEnum valueOf(
    String name,
  ) => _$feature96LearnerBatchSupersedeDtoReasonClassEnumValueOf(name);
}

class Feature96LearnerBatchSupersedeDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const Feature96LearnerBatchSupersedeDtoOutcomeEnum withdrawn =
      _$feature96LearnerBatchSupersedeDtoOutcomeEnum_withdrawn;
  @BuiltValueEnumConst(wireName: r'resubmission_required')
  static const Feature96LearnerBatchSupersedeDtoOutcomeEnum
  resubmissionRequired =
      _$feature96LearnerBatchSupersedeDtoOutcomeEnum_resubmissionRequired;
  @BuiltValueEnumConst(wireName: r'upheld')
  static const Feature96LearnerBatchSupersedeDtoOutcomeEnum upheld =
      _$feature96LearnerBatchSupersedeDtoOutcomeEnum_upheld;

  static Serializer<Feature96LearnerBatchSupersedeDtoOutcomeEnum>
  get serializer => _$feature96LearnerBatchSupersedeDtoOutcomeEnumSerializer;

  const Feature96LearnerBatchSupersedeDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<Feature96LearnerBatchSupersedeDtoOutcomeEnum> get values =>
      _$feature96LearnerBatchSupersedeDtoOutcomeEnumValues;
  static Feature96LearnerBatchSupersedeDtoOutcomeEnum valueOf(String name) =>
      _$feature96LearnerBatchSupersedeDtoOutcomeEnumValueOf(name);
}
