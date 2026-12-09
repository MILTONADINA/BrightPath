//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_publication_grade_cohort_learner_dto.dart';
import 'package:brightpath_api/src/model/academic_publication_grade_version_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_grade_cohort_dto.g.dart';

/// AcademicPublicationGradeCohortDto
///
/// Properties:
/// * [assessmentId]
/// * [maxValue]
/// * [learners]
/// * [latestVersions]
/// * [truncated]
@BuiltValue()
abstract class AcademicPublicationGradeCohortDto
    implements
        Built<
          AcademicPublicationGradeCohortDto,
          AcademicPublicationGradeCohortDtoBuilder
        > {
  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  @BuiltValueField(wireName: r'max_value')
  String get maxValue;

  @BuiltValueField(wireName: r'learners')
  BuiltList<AcademicPublicationGradeCohortLearnerDto> get learners;

  @BuiltValueField(wireName: r'latest_versions')
  BuiltList<AcademicPublicationGradeVersionViewDto> get latestVersions;

  @BuiltValueField(wireName: r'truncated')
  bool get truncated;

  AcademicPublicationGradeCohortDto._();

  factory AcademicPublicationGradeCohortDto([
    void updates(AcademicPublicationGradeCohortDtoBuilder b),
  ]) = _$AcademicPublicationGradeCohortDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationGradeCohortDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationGradeCohortDto> get serializer =>
      _$AcademicPublicationGradeCohortDtoSerializer();
}

class _$AcademicPublicationGradeCohortDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationGradeCohortDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationGradeCohortDto,
    _$AcademicPublicationGradeCohortDto,
  ];

  @override
  final String wireName = r'AcademicPublicationGradeCohortDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationGradeCohortDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assessment_id';
    yield serializers.serialize(
      object.assessmentId,
      specifiedType: const FullType(String),
    );
    yield r'max_value';
    yield serializers.serialize(
      object.maxValue,
      specifiedType: const FullType(String),
    );
    yield r'learners';
    yield serializers.serialize(
      object.learners,
      specifiedType: const FullType(BuiltList, [
        FullType(AcademicPublicationGradeCohortLearnerDto),
      ]),
    );
    yield r'latest_versions';
    yield serializers.serialize(
      object.latestVersions,
      specifiedType: const FullType(BuiltList, [
        FullType(AcademicPublicationGradeVersionViewDto),
      ]),
    );
    yield r'truncated';
    yield serializers.serialize(
      object.truncated,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationGradeCohortDto object, {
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
    required AcademicPublicationGradeCohortDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assessment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentId = valueDes;
          break;
        case r'max_value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.maxValue = valueDes;
          break;
        case r'learners':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AcademicPublicationGradeCohortLearnerDto),
                    ]),
                  )
                  as BuiltList<AcademicPublicationGradeCohortLearnerDto>;
          result.learners.replace(valueDes);
          break;
        case r'latest_versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AcademicPublicationGradeVersionViewDto),
                    ]),
                  )
                  as BuiltList<AcademicPublicationGradeVersionViewDto>;
          result.latestVersions.replace(valueDes);
          break;
        case r'truncated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.truncated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationGradeCohortDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationGradeCohortDtoBuilder();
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
