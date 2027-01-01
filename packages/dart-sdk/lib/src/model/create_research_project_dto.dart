//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_research_project_dto.g.dart';

/// CreateResearchProjectDto
///
/// Properties:
/// * [academicProgramId] - Academic programme in the enrolment school
/// * [title] - Project title
/// * [abstract_] - Project abstract
/// * [researchType] - Research type (e.g. thesis, dissertation)
/// * [studentProgramEnrollmentId] - Student program enrollment identifier
/// * [supervisorId] - Supervisor (staff) identifier
/// * [coSupervisorId] - Co-supervisor (staff) identifier
/// * [status] - Project status
/// * [proposalDate] - Proposal date (ISO 8601)
/// * [keywords] - Keywords (comma-separated string or array)
@BuiltValue()
abstract class CreateResearchProjectDto
    implements
        Built<CreateResearchProjectDto, CreateResearchProjectDtoBuilder> {
  /// Academic programme in the enrolment school
  @BuiltValueField(wireName: r'academic_program_id')
  String get academicProgramId;

  /// Project title
  @BuiltValueField(wireName: r'title')
  String get title;

  /// Project abstract
  @BuiltValueField(wireName: r'abstract')
  String? get abstract_;

  /// Research type (e.g. thesis, dissertation)
  @BuiltValueField(wireName: r'research_type')
  String get researchType;

  /// Student program enrollment identifier
  @BuiltValueField(wireName: r'student_program_enrollment_id')
  String get studentProgramEnrollmentId;

  /// Supervisor (staff) identifier
  @BuiltValueField(wireName: r'supervisor_id')
  String get supervisorId;

  /// Co-supervisor (staff) identifier
  @BuiltValueField(wireName: r'co_supervisor_id')
  String? get coSupervisorId;

  /// Project status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Proposal date (ISO 8601)
  @BuiltValueField(wireName: r'proposal_date')
  String? get proposalDate;

  /// Keywords (comma-separated string or array)
  @BuiltValueField(wireName: r'keywords')
  BuiltList<String>? get keywords;

  CreateResearchProjectDto._();

  factory CreateResearchProjectDto(
          [void updates(CreateResearchProjectDtoBuilder b)]) =
      _$CreateResearchProjectDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateResearchProjectDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateResearchProjectDto> get serializer =>
      _$CreateResearchProjectDtoSerializer();
}

class _$CreateResearchProjectDtoSerializer
    implements PrimitiveSerializer<CreateResearchProjectDto> {
  @override
  final Iterable<Type> types = const [
    CreateResearchProjectDto,
    _$CreateResearchProjectDto
  ];

  @override
  final String wireName = r'CreateResearchProjectDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateResearchProjectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'academic_program_id';
    yield serializers.serialize(
      object.academicProgramId,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    if (object.abstract_ != null) {
      yield r'abstract';
      yield serializers.serialize(
        object.abstract_,
        specifiedType: const FullType(String),
      );
    }
    yield r'research_type';
    yield serializers.serialize(
      object.researchType,
      specifiedType: const FullType(String),
    );
    yield r'student_program_enrollment_id';
    yield serializers.serialize(
      object.studentProgramEnrollmentId,
      specifiedType: const FullType(String),
    );
    yield r'supervisor_id';
    yield serializers.serialize(
      object.supervisorId,
      specifiedType: const FullType(String),
    );
    if (object.coSupervisorId != null) {
      yield r'co_supervisor_id';
      yield serializers.serialize(
        object.coSupervisorId,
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
    CreateResearchProjectDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CreateResearchProjectDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'academic_program_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.academicProgramId = valueDes;
          break;
        case r'title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.title = valueDes;
          break;
        case r'abstract':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.abstract_ = valueDes;
          break;
        case r'research_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.researchType = valueDes;
          break;
        case r'student_program_enrollment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentProgramEnrollmentId = valueDes;
          break;
        case r'supervisor_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.supervisorId = valueDes;
          break;
        case r'co_supervisor_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.coSupervisorId = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.status = valueDes;
          break;
        case r'proposal_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.proposalDate = valueDes;
          break;
        case r'keywords':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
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
  CreateResearchProjectDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateResearchProjectDtoBuilder();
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
