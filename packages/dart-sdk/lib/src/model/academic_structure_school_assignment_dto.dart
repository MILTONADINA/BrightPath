//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/academic_structure_assignment_period_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_structure_school_assignment_dto.g.dart';

/// AcademicStructureSchoolAssignmentDto
///
/// Properties:
/// * [assignmentId] - class_subjects.id
/// * [subjectId]
/// * [subjectName]
/// * [cohortId]
/// * [cohortName]
/// * [periods] - Periods of the cohort academic year
/// * [holderActorId] - Staff member holding the live assignment (responsible-actor candidate)
@BuiltValue()
abstract class AcademicStructureSchoolAssignmentDto
    implements
        Built<
          AcademicStructureSchoolAssignmentDto,
          AcademicStructureSchoolAssignmentDtoBuilder
        > {
  /// class_subjects.id
  @BuiltValueField(wireName: r'assignment_id')
  String get assignmentId;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'subject_name')
  String get subjectName;

  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'cohort_name')
  String get cohortName;

  /// Periods of the cohort academic year
  @BuiltValueField(wireName: r'periods')
  BuiltList<AcademicStructureAssignmentPeriodDto> get periods;

  /// Staff member holding the live assignment (responsible-actor candidate)
  @BuiltValueField(wireName: r'holder_actor_id')
  String get holderActorId;

  AcademicStructureSchoolAssignmentDto._();

  factory AcademicStructureSchoolAssignmentDto([
    void updates(AcademicStructureSchoolAssignmentDtoBuilder b),
  ]) = _$AcademicStructureSchoolAssignmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicStructureSchoolAssignmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicStructureSchoolAssignmentDto> get serializer =>
      _$AcademicStructureSchoolAssignmentDtoSerializer();
}

class _$AcademicStructureSchoolAssignmentDtoSerializer
    implements PrimitiveSerializer<AcademicStructureSchoolAssignmentDto> {
  @override
  final Iterable<Type> types = const [
    AcademicStructureSchoolAssignmentDto,
    _$AcademicStructureSchoolAssignmentDto,
  ];

  @override
  final String wireName = r'AcademicStructureSchoolAssignmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicStructureSchoolAssignmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assignment_id';
    yield serializers.serialize(
      object.assignmentId,
      specifiedType: const FullType(String),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'subject_name';
    yield serializers.serialize(
      object.subjectName,
      specifiedType: const FullType(String),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'cohort_name';
    yield serializers.serialize(
      object.cohortName,
      specifiedType: const FullType(String),
    );
    yield r'periods';
    yield serializers.serialize(
      object.periods,
      specifiedType: const FullType(BuiltList, [
        FullType(AcademicStructureAssignmentPeriodDto),
      ]),
    );
    yield r'holder_actor_id';
    yield serializers.serialize(
      object.holderActorId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicStructureSchoolAssignmentDto object, {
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
    required AcademicStructureSchoolAssignmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assignment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignmentId = valueDes;
          break;
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
          break;
        case r'subject_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectName = valueDes;
          break;
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'cohort_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortName = valueDes;
          break;
        case r'periods':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AcademicStructureAssignmentPeriodDto),
                    ]),
                  )
                  as BuiltList<AcademicStructureAssignmentPeriodDto>;
          result.periods.replace(valueDes);
          break;
        case r'holder_actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.holderActorId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicStructureSchoolAssignmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicStructureSchoolAssignmentDtoBuilder();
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
