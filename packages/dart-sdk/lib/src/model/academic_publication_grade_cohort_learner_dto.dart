//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_grade_cohort_learner_dto.g.dart';

/// AcademicPublicationGradeCohortLearnerDto
///
/// Properties:
/// * [learnerId]
/// * [label]
@BuiltValue()
abstract class AcademicPublicationGradeCohortLearnerDto
    implements
        Built<
          AcademicPublicationGradeCohortLearnerDto,
          AcademicPublicationGradeCohortLearnerDtoBuilder
        > {
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'label')
  String get label;

  AcademicPublicationGradeCohortLearnerDto._();

  factory AcademicPublicationGradeCohortLearnerDto([
    void updates(AcademicPublicationGradeCohortLearnerDtoBuilder b),
  ]) = _$AcademicPublicationGradeCohortLearnerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationGradeCohortLearnerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationGradeCohortLearnerDto> get serializer =>
      _$AcademicPublicationGradeCohortLearnerDtoSerializer();
}

class _$AcademicPublicationGradeCohortLearnerDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationGradeCohortLearnerDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationGradeCohortLearnerDto,
    _$AcademicPublicationGradeCohortLearnerDto,
  ];

  @override
  final String wireName = r'AcademicPublicationGradeCohortLearnerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationGradeCohortLearnerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationGradeCohortLearnerDto object, {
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
    required AcademicPublicationGradeCohortLearnerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationGradeCohortLearnerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationGradeCohortLearnerDtoBuilder();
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
