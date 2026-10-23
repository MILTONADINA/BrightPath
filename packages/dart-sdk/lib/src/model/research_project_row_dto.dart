//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/staff_name_dto.dart';
import 'package:brightpath_api/src/model/program_enrollment_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_project_row_dto.g.dart';

/// ResearchProjectRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentProgramEnrollmentId]
/// * [title]
/// * [abstract_]
/// * [researchType]
/// * [supervisorId]
/// * [coSupervisorId]
/// * [status]
/// * [proposalDate]
/// * [submissionDate]
/// * [defenseDate]
/// * [approvalDate]
/// * [documentUrl]
/// * [keywords]
/// * [createdAt]
/// * [updatedAt]
/// * [supervisor]
/// * [coSupervisor]
/// * [studentProgramEnrollments]
@BuiltValue()
abstract class ResearchProjectRowDto
    implements Built<ResearchProjectRowDto, ResearchProjectRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_program_enrollment_id')
  String get studentProgramEnrollmentId;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'abstract')
  String? get abstract_;

  @BuiltValueField(wireName: r'research_type')
  String get researchType;

  @BuiltValueField(wireName: r'supervisor_id')
  String get supervisorId;

  @BuiltValueField(wireName: r'co_supervisor_id')
  String? get coSupervisorId;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'proposal_date')
  Date? get proposalDate;

  @BuiltValueField(wireName: r'submission_date')
  Date? get submissionDate;

  @BuiltValueField(wireName: r'defense_date')
  Date? get defenseDate;

  @BuiltValueField(wireName: r'approval_date')
  Date? get approvalDate;

  @BuiltValueField(wireName: r'document_url')
  String? get documentUrl;

  @BuiltValueField(wireName: r'keywords')
  BuiltList<String> get keywords;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'supervisor')
  StaffNameDto get supervisor;

  @BuiltValueField(wireName: r'co_supervisor')
  StaffNameDto? get coSupervisor;

  @BuiltValueField(wireName: r'student_program_enrollments')
  ProgramEnrollmentRowDto get studentProgramEnrollments;

  ResearchProjectRowDto._();

  factory ResearchProjectRowDto([
    void updates(ResearchProjectRowDtoBuilder b),
  ]) = _$ResearchProjectRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchProjectRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchProjectRowDto> get serializer =>
      _$ResearchProjectRowDtoSerializer();
}

class _$ResearchProjectRowDtoSerializer
    implements PrimitiveSerializer<ResearchProjectRowDto> {
  @override
  final Iterable<Type> types = const [
    ResearchProjectRowDto,
    _$ResearchProjectRowDto,
  ];

  @override
  final String wireName = r'ResearchProjectRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchProjectRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'student_program_enrollment_id';
    yield serializers.serialize(
      object.studentProgramEnrollmentId,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'abstract';
    yield object.abstract_ == null
        ? null
        : serializers.serialize(
            object.abstract_,
            specifiedType: const FullType.nullable(String),
          );
    yield r'research_type';
    yield serializers.serialize(
      object.researchType,
      specifiedType: const FullType(String),
    );
    yield r'supervisor_id';
    yield serializers.serialize(
      object.supervisorId,
      specifiedType: const FullType(String),
    );
    yield r'co_supervisor_id';
    yield object.coSupervisorId == null
        ? null
        : serializers.serialize(
            object.coSupervisorId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'proposal_date';
    yield object.proposalDate == null
        ? null
        : serializers.serialize(
            object.proposalDate,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'submission_date';
    yield object.submissionDate == null
        ? null
        : serializers.serialize(
            object.submissionDate,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'defense_date';
    yield object.defenseDate == null
        ? null
        : serializers.serialize(
            object.defenseDate,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'approval_date';
    yield object.approvalDate == null
        ? null
        : serializers.serialize(
            object.approvalDate,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'document_url';
    yield object.documentUrl == null
        ? null
        : serializers.serialize(
            object.documentUrl,
            specifiedType: const FullType.nullable(String),
          );
    yield r'keywords';
    yield serializers.serialize(
      object.keywords,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'supervisor';
    yield serializers.serialize(
      object.supervisor,
      specifiedType: const FullType(StaffNameDto),
    );
    yield r'co_supervisor';
    yield object.coSupervisor == null
        ? null
        : serializers.serialize(
            object.coSupervisor,
            specifiedType: const FullType.nullable(StaffNameDto),
          );
    yield r'student_program_enrollments';
    yield serializers.serialize(
      object.studentProgramEnrollments,
      specifiedType: const FullType(ProgramEnrollmentRowDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchProjectRowDto object, {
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
    required ResearchProjectRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'student_program_enrollment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentProgramEnrollmentId = valueDes;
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
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.abstract_ = valueDes;
          break;
        case r'research_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.researchType = valueDes;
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
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.coSupervisorId = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'proposal_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.proposalDate = valueDes;
          break;
        case r'submission_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.submissionDate = valueDes;
          break;
        case r'defense_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.defenseDate = valueDes;
          break;
        case r'approval_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.approvalDate = valueDes;
          break;
        case r'document_url':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.documentUrl = valueDes;
          break;
        case r'keywords':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.keywords.replace(valueDes);
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'supervisor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(StaffNameDto),
          ) as StaffNameDto;
          result.supervisor.replace(valueDes);
          break;
        case r'co_supervisor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(StaffNameDto),
          ) as StaffNameDto?;
          if (valueDes == null) continue;
          result.coSupervisor.replace(valueDes);
          break;
        case r'student_program_enrollments':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ProgramEnrollmentRowDto),
          ) as ProgramEnrollmentRowDto;
          result.studentProgramEnrollments.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchProjectRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchProjectRowDtoBuilder();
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
