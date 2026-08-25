//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_research_project_dto.g.dart';

/// UpdateResearchProjectDto
///
/// Properties:
/// * [studentProgramEnrollmentId] - Student program enrollment identifier
/// * [title] - Project title
/// * [abstract_] - Project abstract
/// * [researchType] - Research type
/// * [coSupervisorId] - Co-supervisor (staff) identifier
/// * [supervisorId] - Supervisor (staff) identifier
/// * [status] - Project status
/// * [proposalDate] - Proposal date (ISO 8601)
/// * [submissionDate] - Submission date (ISO 8601)
/// * [keywords] - Keywords (comma-separated string or array)
@BuiltValue()
abstract class UpdateResearchProjectDto
    implements
        Built<UpdateResearchProjectDto, UpdateResearchProjectDtoBuilder> {
  /// Student program enrollment identifier
  @BuiltValueField(wireName: r'student_program_enrollment_id')
  String? get studentProgramEnrollmentId;

  /// Project title
  @BuiltValueField(wireName: r'title')
  String? get title;

  /// Project abstract
  @BuiltValueField(wireName: r'abstract')
  String? get abstract_;

  /// Research type
  @BuiltValueField(wireName: r'research_type')
  String? get researchType;

  /// Co-supervisor (staff) identifier
  @BuiltValueField(wireName: r'co_supervisor_id')
  String? get coSupervisorId;

  /// Supervisor (staff) identifier
  @BuiltValueField(wireName: r'supervisor_id')
  String? get supervisorId;

  /// Project status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Proposal date (ISO 8601)
  @BuiltValueField(wireName: r'proposal_date')
  String? get proposalDate;

  /// Submission date (ISO 8601)
  @BuiltValueField(wireName: r'submission_date')
  String? get submissionDate;

  /// Keywords (comma-separated string or array)
  @BuiltValueField(wireName: r'keywords')
  BuiltList<String>? get keywords;

  UpdateResearchProjectDto._();

  factory UpdateResearchProjectDto([
    void updates(UpdateResearchProjectDtoBuilder b),
  ]) = _$UpdateResearchProjectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateResearchProjectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateResearchProjectDto> get serializer =>
      _$UpdateResearchProjectDtoSerializer();
}

class _$UpdateResearchProjectDtoSerializer
    implements PrimitiveSerializer<UpdateResearchProjectDto> {
  @override
  final Iterable<Type> types = const [
    UpdateResearchProjectDto,
    _$UpdateResearchProjectDto,
  ];

  @override
  final String wireName = r'UpdateResearchProjectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateResearchProjectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.studentProgramEnrollmentId != null) {
      yield r'student_program_enrollment_id';
      yield serializers.serialize(
        object.studentProgramEnrollmentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(String),
      );
    }
    if (object.abstract_ != null) {
      yield r'abstract';
      yield serializers.serialize(
        object.abstract_,
        specifiedType: const FullType(String),
      );
    }
    if (object.researchType != null) {
      yield r'research_type';
      yield serializers.serialize(
        object.researchType,
        specifiedType: const FullType(String),
      );
    }
    if (object.coSupervisorId != null) {
      yield r'co_supervisor_id';
      yield serializers.serialize(
        object.coSupervisorId,
        specifiedType: const FullType(String),
      );
    }
    if (object.supervisorId != null) {
      yield r'supervisor_id';
      yield serializers.serialize(
        object.supervisorId,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.proposalDate != null) {
      yield r'proposal_date';
      yield serializers.serialize(
        object.proposalDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.submissionDate != null) {
      yield r'submission_date';
      yield serializers.serialize(
        object.submissionDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.keywords != null) {
      yield r'keywords';
      yield serializers.serialize(
        object.keywords,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateResearchProjectDto object, {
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
    required UpdateResearchProjectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_program_enrollment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentProgramEnrollmentId = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'abstract':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.abstract_ = valueDes;
          break;
        case r'research_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.researchType = valueDes;
          break;
        case r'co_supervisor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.coSupervisorId = valueDes;
          break;
        case r'supervisor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supervisorId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'proposal_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.proposalDate = valueDes;
          break;
        case r'submission_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.submissionDate = valueDes;
          break;
        case r'keywords':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.keywords.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateResearchProjectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateResearchProjectDtoBuilder();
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
