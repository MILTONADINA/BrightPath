//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/learner_onboarding_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_learner_onboarding_batch_dto.g.dart';

/// CreateLearnerOnboardingBatchDto
///
/// Properties:
/// * [learners] - Learners to onboard (1 to 1500)
@BuiltValue()
abstract class CreateLearnerOnboardingBatchDto
    implements
        Built<
          CreateLearnerOnboardingBatchDto,
          CreateLearnerOnboardingBatchDtoBuilder
        > {
  /// Learners to onboard (1 to 1500)
  @BuiltValueField(wireName: r'learners')
  BuiltList<LearnerOnboardingRowDto> get learners;

  CreateLearnerOnboardingBatchDto._();

  factory CreateLearnerOnboardingBatchDto([
    void updates(CreateLearnerOnboardingBatchDtoBuilder b),
  ]) = _$CreateLearnerOnboardingBatchDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateLearnerOnboardingBatchDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateLearnerOnboardingBatchDto> get serializer =>
      _$CreateLearnerOnboardingBatchDtoSerializer();
}

class _$CreateLearnerOnboardingBatchDtoSerializer
    implements PrimitiveSerializer<CreateLearnerOnboardingBatchDto> {
  @override
  final Iterable<Type> types = const [
    CreateLearnerOnboardingBatchDto,
    _$CreateLearnerOnboardingBatchDto,
  ];

  @override
  final String wireName = r'CreateLearnerOnboardingBatchDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateLearnerOnboardingBatchDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learners';
    yield serializers.serialize(
      object.learners,
      specifiedType: const FullType(BuiltList, [
        FullType(LearnerOnboardingRowDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateLearnerOnboardingBatchDto object, {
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
    required CreateLearnerOnboardingBatchDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learners':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(LearnerOnboardingRowDto),
            ]),
          ) as BuiltList<LearnerOnboardingRowDto>;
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
  CreateLearnerOnboardingBatchDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateLearnerOnboardingBatchDtoBuilder();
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
