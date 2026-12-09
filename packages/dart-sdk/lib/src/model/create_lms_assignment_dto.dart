//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_lms_assignment_dto.g.dart';

/// CreateLmsAssignmentDto
///
/// Properties:
/// * [courseId] - Not an approved anchor: a value is refused with ASSIGNMENT_ANCHOR_INVALID.
/// * [courseOfferingId]
/// * [subjectId]
/// * [classId]
/// * [title]
/// * [description]
/// * [instructions]
/// * [maxScore] - Must be greater than 0; a zero or negative maximum is refused.
/// * [submissionFormat]
/// * [dueDate]
/// * [allowLateSubmission] - Legacy wire field. Never read or written on the enabled path; true is refused with ASSIGNMENT_MUTABLE_POLICY_FIELD_FORBIDDEN.
/// * [latePenaltyPercent] - Legacy wire field. A penalty exists only as an authorized consequence record; any value is refused.
/// * [isPublished] - Legacy wire field. Publication is POST /lms/assignments/:id/publish; true is refused.
/// * [createdBy]
@BuiltValue()
abstract class CreateLmsAssignmentDto
    implements Built<CreateLmsAssignmentDto, CreateLmsAssignmentDtoBuilder> {
  /// Not an approved anchor: a value is refused with ASSIGNMENT_ANCHOR_INVALID.
  @Deprecated('courseId has been deprecated')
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

  /// Must be greater than 0; a zero or negative maximum is refused.
  @BuiltValueField(wireName: r'max_score')
  num? get maxScore;

  @BuiltValueField(wireName: r'submission_format')
  CreateLmsAssignmentDtoSubmissionFormatEnum? get submissionFormat;
  // enum submissionFormatEnum {  text_entry,  external_link,  file_upload,  online_quiz,  };

  @BuiltValueField(wireName: r'due_date')
  DateTime? get dueDate;

  /// Legacy wire field. Never read or written on the enabled path; true is refused with ASSIGNMENT_MUTABLE_POLICY_FIELD_FORBIDDEN.
  @Deprecated('allowLateSubmission has been deprecated')
  @BuiltValueField(wireName: r'allow_late_submission')
  bool? get allowLateSubmission;

  /// Legacy wire field. A penalty exists only as an authorized consequence record; any value is refused.
  @Deprecated('latePenaltyPercent has been deprecated')
  @BuiltValueField(wireName: r'late_penalty_percent')
  num? get latePenaltyPercent;

  /// Legacy wire field. Publication is POST /lms/assignments/:id/publish; true is refused.
  @Deprecated('isPublished has been deprecated')
  @BuiltValueField(wireName: r'is_published')
  bool? get isPublished;

  @BuiltValueField(wireName: r'created_by')
  String? get createdBy;

  CreateLmsAssignmentDto._();

  factory CreateLmsAssignmentDto([
    void updates(CreateLmsAssignmentDtoBuilder b),
  ]) = _$CreateLmsAssignmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateLmsAssignmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateLmsAssignmentDto> get serializer =>
      _$CreateLmsAssignmentDtoSerializer();
}

class _$CreateLmsAssignmentDtoSerializer
    implements PrimitiveSerializer<CreateLmsAssignmentDto> {
  @override
  final Iterable<Type> types = const [
    CreateLmsAssignmentDto,
    _$CreateLmsAssignmentDto,
  ];

  @override
  final String wireName = r'CreateLmsAssignmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateLmsAssignmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.courseId != null) {
      yield r'course_id';
      yield serializers.serialize(
        object.courseId,
        specifiedType: const FullType(String),
      );
    }
    if (object.courseOfferingId != null) {
      yield r'course_offering_id';
      yield serializers.serialize(
        object.courseOfferingId,
        specifiedType: const FullType(String),
      );
    }
    if (object.subjectId != null) {
      yield r'subject_id';
      yield serializers.serialize(
        object.subjectId,
        specifiedType: const FullType(String),
      );
    }
    if (object.classId != null) {
      yield r'class_id';
      yield serializers.serialize(
        object.classId,
        specifiedType: const FullType(String),
      );
    }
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
    if (object.instructions != null) {
      yield r'instructions';
      yield serializers.serialize(
        object.instructions,
        specifiedType: const FullType(String),
      );
    }
    if (object.maxScore != null) {
      yield r'max_score';
      yield serializers.serialize(
        object.maxScore,
        specifiedType: const FullType(num),
      );
    }
    if (object.submissionFormat != null) {
      yield r'submission_format';
      yield serializers.serialize(
        object.submissionFormat,
        specifiedType: const FullType(
          CreateLmsAssignmentDtoSubmissionFormatEnum,
        ),
      );
    }
    if (object.dueDate != null) {
      yield r'due_date';
      yield serializers.serialize(
        object.dueDate,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.allowLateSubmission != null) {
      yield r'allow_late_submission';
      yield serializers.serialize(
        object.allowLateSubmission,
        specifiedType: const FullType(bool),
      );
    }
    if (object.latePenaltyPercent != null) {
      yield r'late_penalty_percent';
      yield serializers.serialize(
        object.latePenaltyPercent,
        specifiedType: const FullType(num),
      );
    }
    if (object.isPublished != null) {
      yield r'is_published';
      yield serializers.serialize(
        object.isPublished,
        specifiedType: const FullType(bool),
      );
    }
    if (object.createdBy != null) {
      yield r'created_by';
      yield serializers.serialize(
        object.createdBy,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateLmsAssignmentDto object, {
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
    required CreateLmsAssignmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'course_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseId = valueDes;
          break;
        case r'course_offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseOfferingId = valueDes;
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
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.instructions = valueDes;
          break;
        case r'max_score':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxScore = valueDes;
          break;
        case r'submission_format':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateLmsAssignmentDtoSubmissionFormatEnum,
                    ),
                  )
                  as CreateLmsAssignmentDtoSubmissionFormatEnum;
          result.submissionFormat = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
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
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.latePenaltyPercent = valueDes;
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
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateLmsAssignmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateLmsAssignmentDtoBuilder();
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

class CreateLmsAssignmentDtoSubmissionFormatEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'text_entry')
  static const CreateLmsAssignmentDtoSubmissionFormatEnum textEntry =
      _$createLmsAssignmentDtoSubmissionFormatEnum_textEntry;
  @BuiltValueEnumConst(wireName: r'external_link')
  static const CreateLmsAssignmentDtoSubmissionFormatEnum externalLink =
      _$createLmsAssignmentDtoSubmissionFormatEnum_externalLink;
  @BuiltValueEnumConst(wireName: r'file_upload')
  static const CreateLmsAssignmentDtoSubmissionFormatEnum fileUpload =
      _$createLmsAssignmentDtoSubmissionFormatEnum_fileUpload;
  @BuiltValueEnumConst(wireName: r'online_quiz')
  static const CreateLmsAssignmentDtoSubmissionFormatEnum onlineQuiz =
      _$createLmsAssignmentDtoSubmissionFormatEnum_onlineQuiz;

  static Serializer<CreateLmsAssignmentDtoSubmissionFormatEnum>
  get serializer => _$createLmsAssignmentDtoSubmissionFormatEnumSerializer;

  const CreateLmsAssignmentDtoSubmissionFormatEnum._(String name) : super(name);

  static BuiltSet<CreateLmsAssignmentDtoSubmissionFormatEnum> get values =>
      _$createLmsAssignmentDtoSubmissionFormatEnumValues;
  static CreateLmsAssignmentDtoSubmissionFormatEnum valueOf(String name) =>
      _$createLmsAssignmentDtoSubmissionFormatEnumValueOf(name);
}
