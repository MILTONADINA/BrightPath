//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/learner_onboarding_outcome_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'learner_onboarding_batch_response_dto.g.dart';

/// LearnerOnboardingBatchResponseDto
///
/// Properties:
/// * [created] - Learners created by this request
/// * [alreadyRecorded] - Learners already recorded under the same intent
/// * [refused] - Learners not written
/// * [learners] - One outcome per request item, in request order
@BuiltValue()
abstract class LearnerOnboardingBatchResponseDto
    implements
        Built<
          LearnerOnboardingBatchResponseDto,
          LearnerOnboardingBatchResponseDtoBuilder
        > {
  /// Learners created by this request
  @BuiltValueField(wireName: r'created')
  num get created;

  /// Learners already recorded under the same intent
  @BuiltValueField(wireName: r'already_recorded')
  num get alreadyRecorded;

  /// Learners not written
  @BuiltValueField(wireName: r'refused')
  num get refused;

  /// One outcome per request item, in request order
  @BuiltValueField(wireName: r'learners')
  BuiltList<LearnerOnboardingOutcomeDto> get learners;

  LearnerOnboardingBatchResponseDto._();

  factory LearnerOnboardingBatchResponseDto([
    void updates(LearnerOnboardingBatchResponseDtoBuilder b),
  ]) = _$LearnerOnboardingBatchResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LearnerOnboardingBatchResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LearnerOnboardingBatchResponseDto> get serializer =>
      _$LearnerOnboardingBatchResponseDtoSerializer();
}

class _$LearnerOnboardingBatchResponseDtoSerializer
    implements PrimitiveSerializer<LearnerOnboardingBatchResponseDto> {
  @override
  final Iterable<Type> types = const [
    LearnerOnboardingBatchResponseDto,
    _$LearnerOnboardingBatchResponseDto,
  ];

  @override
  final String wireName = r'LearnerOnboardingBatchResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LearnerOnboardingBatchResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'created';
    yield serializers.serialize(
      object.created,
      specifiedType: const FullType(num),
    );
    yield r'already_recorded';
    yield serializers.serialize(
      object.alreadyRecorded,
      specifiedType: const FullType(num),
    );
    yield r'refused';
    yield serializers.serialize(
      object.refused,
      specifiedType: const FullType(num),
    );
    yield r'learners';
    yield serializers.serialize(
      object.learners,
      specifiedType: const FullType(BuiltList, [
        FullType(LearnerOnboardingOutcomeDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LearnerOnboardingBatchResponseDto object, {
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
    required LearnerOnboardingBatchResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'created':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.created = valueDes;
          break;
        case r'already_recorded':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.alreadyRecorded = valueDes;
          break;
        case r'refused':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.refused = valueDes;
          break;
        case r'learners':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(LearnerOnboardingOutcomeDto),
            ]),
          ) as BuiltList<LearnerOnboardingOutcomeDto>;
          result.learners.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LearnerOnboardingBatchResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LearnerOnboardingBatchResponseDtoBuilder();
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
