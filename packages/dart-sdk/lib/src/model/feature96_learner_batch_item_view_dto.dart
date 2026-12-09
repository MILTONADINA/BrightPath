//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_learner_batch_item_view_dto.g.dart';

/// Feature96LearnerBatchItemViewDto
///
/// Properties:
/// * [itemIndex]
/// * [itemId]
/// * [learnerNumber]
/// * [firstName]
/// * [lastName]
/// * [outcome]
/// * [errorCode]
/// * [validationCode]
/// * [policyVersion]
/// * [effectId]
/// * [studentId]
/// * [enrollmentId]
/// * [supersedingOutcome] - Latest appended superseding outcome (FR-005), if any
@BuiltValue()
abstract class Feature96LearnerBatchItemViewDto
    implements
        Built<
          Feature96LearnerBatchItemViewDto,
          Feature96LearnerBatchItemViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'item_index')
  num get itemIndex;

  @BuiltValueField(wireName: r'item_id')
  String get itemId;

  @BuiltValueField(wireName: r'learner_number')
  String get learnerNumber;

  @BuiltValueField(wireName: r'first_name')
  String get firstName;

  @BuiltValueField(wireName: r'last_name')
  String get lastName;

  @BuiltValueField(wireName: r'outcome')
  Feature96LearnerBatchItemViewDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  pending,  committed,  rejected,  conflicted,  indeterminate,  skipped_duplicate,  };

  @BuiltValueField(wireName: r'error_code')
  String? get errorCode;

  @BuiltValueField(wireName: r'validation_code')
  String? get validationCode;

  @BuiltValueField(wireName: r'policy_version')
  String? get policyVersion;

  @BuiltValueField(wireName: r'effect_id')
  String? get effectId;

  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  @BuiltValueField(wireName: r'enrollment_id')
  String? get enrollmentId;

  /// Latest appended superseding outcome (FR-005), if any
  @BuiltValueField(wireName: r'superseding_outcome')
  String? get supersedingOutcome;

  Feature96LearnerBatchItemViewDto._();

  factory Feature96LearnerBatchItemViewDto([
    void updates(Feature96LearnerBatchItemViewDtoBuilder b),
  ]) = _$Feature96LearnerBatchItemViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96LearnerBatchItemViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96LearnerBatchItemViewDto> get serializer =>
      _$Feature96LearnerBatchItemViewDtoSerializer();
}

class _$Feature96LearnerBatchItemViewDtoSerializer
    implements PrimitiveSerializer<Feature96LearnerBatchItemViewDto> {
  @override
  final Iterable<Type> types = const [
    Feature96LearnerBatchItemViewDto,
    _$Feature96LearnerBatchItemViewDto,
  ];

  @override
  final String wireName = r'Feature96LearnerBatchItemViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96LearnerBatchItemViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'item_index';
    yield serializers.serialize(
      object.itemIndex,
      specifiedType: const FullType(num),
    );
    yield r'item_id';
    yield serializers.serialize(
      object.itemId,
      specifiedType: const FullType(String),
    );
    yield r'learner_number';
    yield serializers.serialize(
      object.learnerNumber,
      specifiedType: const FullType(String),
    );
    yield r'first_name';
    yield serializers.serialize(
      object.firstName,
      specifiedType: const FullType(String),
    );
    yield r'last_name';
    yield serializers.serialize(
      object.lastName,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        Feature96LearnerBatchItemViewDtoOutcomeEnum,
      ),
    );
    if (object.errorCode != null) {
      yield r'error_code';
      yield serializers.serialize(
        object.errorCode,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.validationCode != null) {
      yield r'validation_code';
      yield serializers.serialize(
        object.validationCode,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.policyVersion != null) {
      yield r'policy_version';
      yield serializers.serialize(
        object.policyVersion,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.effectId != null) {
      yield r'effect_id';
      yield serializers.serialize(
        object.effectId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.enrollmentId != null) {
      yield r'enrollment_id';
      yield serializers.serialize(
        object.enrollmentId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.supersedingOutcome != null) {
      yield r'superseding_outcome';
      yield serializers.serialize(
        object.supersedingOutcome,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature96LearnerBatchItemViewDto object, {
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
    required Feature96LearnerBatchItemViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'item_index':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.itemIndex = valueDes;
          break;
        case r'item_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.itemId = valueDes;
          break;
        case r'learner_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerNumber = valueDes;
          break;
        case r'first_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.firstName = valueDes;
          break;
        case r'last_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lastName = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      Feature96LearnerBatchItemViewDtoOutcomeEnum,
                    ),
                  )
                  as Feature96LearnerBatchItemViewDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'error_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.errorCode = valueDes;
          break;
        case r'validation_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.validationCode = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.policyVersion = valueDes;
          break;
        case r'effect_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.effectId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.studentId = valueDes;
          break;
        case r'enrollment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.enrollmentId = valueDes;
          break;
        case r'superseding_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedingOutcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Feature96LearnerBatchItemViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96LearnerBatchItemViewDtoBuilder();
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

class Feature96LearnerBatchItemViewDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const Feature96LearnerBatchItemViewDtoOutcomeEnum pending =
      _$feature96LearnerBatchItemViewDtoOutcomeEnum_pending;
  @BuiltValueEnumConst(wireName: r'committed')
  static const Feature96LearnerBatchItemViewDtoOutcomeEnum committed =
      _$feature96LearnerBatchItemViewDtoOutcomeEnum_committed;
  @BuiltValueEnumConst(wireName: r'rejected')
  static const Feature96LearnerBatchItemViewDtoOutcomeEnum rejected =
      _$feature96LearnerBatchItemViewDtoOutcomeEnum_rejected;
  @BuiltValueEnumConst(wireName: r'conflicted')
  static const Feature96LearnerBatchItemViewDtoOutcomeEnum conflicted =
      _$feature96LearnerBatchItemViewDtoOutcomeEnum_conflicted;
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const Feature96LearnerBatchItemViewDtoOutcomeEnum indeterminate =
      _$feature96LearnerBatchItemViewDtoOutcomeEnum_indeterminate;
  @BuiltValueEnumConst(wireName: r'skipped_duplicate')
  static const Feature96LearnerBatchItemViewDtoOutcomeEnum skippedDuplicate =
      _$feature96LearnerBatchItemViewDtoOutcomeEnum_skippedDuplicate;

  static Serializer<Feature96LearnerBatchItemViewDtoOutcomeEnum>
  get serializer => _$feature96LearnerBatchItemViewDtoOutcomeEnumSerializer;

  const Feature96LearnerBatchItemViewDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<Feature96LearnerBatchItemViewDtoOutcomeEnum> get values =>
      _$feature96LearnerBatchItemViewDtoOutcomeEnumValues;
  static Feature96LearnerBatchItemViewDtoOutcomeEnum valueOf(String name) =>
      _$feature96LearnerBatchItemViewDtoOutcomeEnumValueOf(name);
}
