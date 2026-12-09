//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_publication_learner_base_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_submit_grades_dto.g.dart';

/// AcademicPublicationSubmitGradesDto
///
/// Properties:
/// * [intentId]
/// * [assessmentId]
/// * [baseVersions]
@BuiltValue()
abstract class AcademicPublicationSubmitGradesDto
    implements
        Built<
          AcademicPublicationSubmitGradesDto,
          AcademicPublicationSubmitGradesDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  @BuiltValueField(wireName: r'base_versions')
  BuiltList<AcademicPublicationLearnerBaseVersionDto> get baseVersions;

  AcademicPublicationSubmitGradesDto._();

  factory AcademicPublicationSubmitGradesDto([
    void updates(AcademicPublicationSubmitGradesDtoBuilder b),
  ]) = _$AcademicPublicationSubmitGradesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationSubmitGradesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationSubmitGradesDto> get serializer =>
      _$AcademicPublicationSubmitGradesDtoSerializer();
}

class _$AcademicPublicationSubmitGradesDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationSubmitGradesDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationSubmitGradesDto,
    _$AcademicPublicationSubmitGradesDto,
  ];

  @override
  final String wireName = r'AcademicPublicationSubmitGradesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationSubmitGradesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'assessment_id';
    yield serializers.serialize(
      object.assessmentId,
      specifiedType: const FullType(String),
    );
    yield r'base_versions';
    yield serializers.serialize(
      object.baseVersions,
      specifiedType: const FullType(BuiltList, [
        FullType(AcademicPublicationLearnerBaseVersionDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationSubmitGradesDto object, {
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
    required AcademicPublicationSubmitGradesDtoBuilder result,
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
        case r'assessment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentId = valueDes;
          break;
        case r'base_versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AcademicPublicationLearnerBaseVersionDto),
                    ]),
                  )
                  as BuiltList<AcademicPublicationLearnerBaseVersionDto>;
          result.baseVersions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationSubmitGradesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationSubmitGradesDtoBuilder();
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
