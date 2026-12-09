//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_assignment_dto.g.dart';

/// UpdateAssignmentDto
///
/// Properties:
/// * [title] - Assignment title
/// * [description] - Assignment description
/// * [instructions] - Detailed instructions for the assignment
/// * [assignmentType] - Type of assignment (e.g. homework, project)
/// * [courseId] - Course identifier
/// * [classSectionId] - Class section identifier (mapped to class_id)
/// * [subjectId] - Subject identifier
/// * [termId] - Term identifier
/// * [dueDate] - Due date in ISO 8601 format
/// * [totalPoints] - Total points (mapped to max_score)
/// * [status] - Assignment status (e.g. draft, published)
/// * [allowLateSubmission] - Whether submissions are accepted after the due date
/// * [latePenaltyPercent] - Percentage penalty applied to late submissions (0-100)
@BuiltValue()
abstract class UpdateAssignmentDto
    implements Built<UpdateAssignmentDto, UpdateAssignmentDtoBuilder> {
  /// Assignment title
  @BuiltValueField(wireName: r'title')
  String? get title;

  /// Assignment description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Detailed instructions for the assignment
  @BuiltValueField(wireName: r'instructions')
  String? get instructions;

  /// Type of assignment (e.g. homework, project)
  @BuiltValueField(wireName: r'assignment_type')
  String? get assignmentType;

  /// Course identifier
  @BuiltValueField(wireName: r'course_id')
  String? get courseId;

  /// Class section identifier (mapped to class_id)
  @BuiltValueField(wireName: r'class_section_id')
  String? get classSectionId;

  /// Subject identifier
  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  /// Term identifier
  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  /// Due date in ISO 8601 format
  @BuiltValueField(wireName: r'due_date')
  String? get dueDate;

  /// Total points (mapped to max_score)
  @BuiltValueField(wireName: r'total_points')
  num? get totalPoints;

  /// Assignment status (e.g. draft, published)
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Whether submissions are accepted after the due date
  @BuiltValueField(wireName: r'allow_late_submission')
  bool? get allowLateSubmission;

  /// Percentage penalty applied to late submissions (0-100)
  @BuiltValueField(wireName: r'late_penalty_percent')
  num? get latePenaltyPercent;

  UpdateAssignmentDto._();

  factory UpdateAssignmentDto([void updates(UpdateAssignmentDtoBuilder b)]) =
      _$UpdateAssignmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateAssignmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateAssignmentDto> get serializer =>
      _$UpdateAssignmentDtoSerializer();
}

class _$UpdateAssignmentDtoSerializer
    implements PrimitiveSerializer<UpdateAssignmentDto> {
  @override
  final Iterable<Type> types = const [
    UpdateAssignmentDto,
    _$UpdateAssignmentDto,
  ];

  @override
  final String wireName = r'UpdateAssignmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateAssignmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.title != null) {
      yield r'title';
      yield serializers.serialize(
        object.title,
        specifiedType: const FullType(String),
      );
    }
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.instructions != null) {
      yield r'instructions';
      yield serializers.serialize(
        object.instructions,
        specifiedType: const FullType(String),
      );
    }
    if (object.assignmentType != null) {
      yield r'assignment_type';
      yield serializers.serialize(
        object.assignmentType,
        specifiedType: const FullType(String),
      );
    }
    if (object.courseId != null) {
      yield r'course_id';
      yield serializers.serialize(
        object.courseId,
        specifiedType: const FullType(String),
      );
    }
    if (object.classSectionId != null) {
      yield r'class_section_id';
      yield serializers.serialize(
        object.classSectionId,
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
    if (object.termId != null) {
      yield r'term_id';
      yield serializers.serialize(
        object.termId,
        specifiedType: const FullType(String),
      );
    }
    if (object.dueDate != null) {
      yield r'due_date';
      yield serializers.serialize(
        object.dueDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.totalPoints != null) {
      yield r'total_points';
      yield serializers.serialize(
        object.totalPoints,
        specifiedType: const FullType(num),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateAssignmentDto object, {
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
    required UpdateAssignmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
        case r'assignment_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignmentType = valueDes;
          break;
        case r'course_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseId = valueDes;
          break;
        case r'class_section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classSectionId = valueDes;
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
        case r'term_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dueDate = valueDes;
          break;
        case r'total_points':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalPoints = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateAssignmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateAssignmentDtoBuilder();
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
