//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_assignment_record_view_dto.g.dart';

/// LmsAssignmentRecordViewDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [courseId]
/// * [courseOfferingId]
/// * [subjectId]
/// * [classId]
/// * [title]
/// * [description]
/// * [instructions]
/// * [maxScore]
/// * [dueDate]
/// * [allowLateSubmission]
/// * [latePenaltyPercent]
/// * [createdBy]
/// * [isPublished]
/// * [organizationId]
/// * [anchorKind]
/// * [assignmentVersion]
/// * [lifecycleState]
/// * [policyVersion]
/// * [submissionFormat]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class LmsAssignmentRecordViewDto
    implements
        Built<LmsAssignmentRecordViewDto, LmsAssignmentRecordViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'course_id')
  String? get courseId;

  @BuiltValueField(wireName: r'course_offering_id')
  String? get courseOfferingId;

  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String get description;

  @BuiltValueField(wireName: r'instructions')
  String? get instructions;

  @BuiltValueField(wireName: r'max_score')
  num get maxScore;

  @BuiltValueField(wireName: r'due_date')
  String? get dueDate;

  @BuiltValueField(wireName: r'allow_late_submission')
  bool get allowLateSubmission;

  @BuiltValueField(wireName: r'late_penalty_percent')
  num? get latePenaltyPercent;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'is_published')
  bool get isPublished;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'anchor_kind')
  String get anchorKind;

  @BuiltValueField(wireName: r'assignment_version')
  num get assignmentVersion;

  @BuiltValueField(wireName: r'lifecycle_state')
  String get lifecycleState;

  @BuiltValueField(wireName: r'policy_version')
  num? get policyVersion;

  @BuiltValueField(wireName: r'submission_format')
  String? get submissionFormat;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  LmsAssignmentRecordViewDto._();

  factory LmsAssignmentRecordViewDto([
    void updates(LmsAssignmentRecordViewDtoBuilder b),
  ]) = _$LmsAssignmentRecordViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsAssignmentRecordViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsAssignmentRecordViewDto> get serializer =>
      _$LmsAssignmentRecordViewDtoSerializer();
}

class _$LmsAssignmentRecordViewDtoSerializer
    implements PrimitiveSerializer<LmsAssignmentRecordViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsAssignmentRecordViewDto,
    _$LmsAssignmentRecordViewDto,
  ];

  @override
  final String wireName = r'LmsAssignmentRecordViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsAssignmentRecordViewDto object, {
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
    yield r'course_id';
    yield object.courseId == null
        ? null
        : serializers.serialize(
            object.courseId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'course_offering_id';
    yield object.courseOfferingId == null
        ? null
        : serializers.serialize(
            object.courseOfferingId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'subject_id';
    yield object.subjectId == null
        ? null
        : serializers.serialize(
            object.subjectId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'class_id';
    yield object.classId == null
        ? null
        : serializers.serialize(
            object.classId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    yield r'instructions';
    yield object.instructions == null
        ? null
        : serializers.serialize(
            object.instructions,
            specifiedType: const FullType.nullable(String),
          );
    yield r'max_score';
    yield serializers.serialize(
      object.maxScore,
      specifiedType: const FullType(num),
    );
    yield r'due_date';
    yield object.dueDate == null
        ? null
        : serializers.serialize(
            object.dueDate,
            specifiedType: const FullType.nullable(String),
          );
    yield r'allow_late_submission';
    yield serializers.serialize(
      object.allowLateSubmission,
      specifiedType: const FullType(bool),
    );
    yield r'late_penalty_percent';
    yield object.latePenaltyPercent == null
        ? null
        : serializers.serialize(
            object.latePenaltyPercent,
            specifiedType: const FullType.nullable(num),
          );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'is_published';
    yield serializers.serialize(
      object.isPublished,
      specifiedType: const FullType(bool),
    );
    yield r'organization_id';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'anchor_kind';
    yield serializers.serialize(
      object.anchorKind,
      specifiedType: const FullType(String),
    );
    yield r'assignment_version';
    yield serializers.serialize(
      object.assignmentVersion,
      specifiedType: const FullType(num),
    );
    yield r'lifecycle_state';
    yield serializers.serialize(
      object.lifecycleState,
      specifiedType: const FullType(String),
    );
    yield r'policy_version';
    yield object.policyVersion == null
        ? null
        : serializers.serialize(
            object.policyVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'submission_format';
    yield object.submissionFormat == null
        ? null
        : serializers.serialize(
            object.submissionFormat,
            specifiedType: const FullType.nullable(String),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsAssignmentRecordViewDto object, {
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
    required LmsAssignmentRecordViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'course_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.courseId = valueDes;
          break;
        case r'course_offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.courseOfferingId = valueDes;
          break;
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.subjectId = valueDes;
          break;
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.classId = valueDes;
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
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'instructions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.instructions = valueDes;
          break;
        case r'max_score':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxScore = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.dueDate = valueDes;
          break;
        case r'allow_late_submission':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.allowLateSubmission = valueDes;
          break;
        case r'late_penalty_percent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.latePenaltyPercent = valueDes;
          break;
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdBy = valueDes;
          break;
        case r'is_published':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isPublished = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'anchor_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.anchorKind = valueDes;
          break;
        case r'assignment_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.assignmentVersion = valueDes;
          break;
        case r'lifecycle_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lifecycleState = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.policyVersion = valueDes;
          break;
        case r'submission_format':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.submissionFormat = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsAssignmentRecordViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsAssignmentRecordViewDtoBuilder();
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
