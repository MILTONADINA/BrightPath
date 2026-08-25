//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_lms_assignment_dto.g.dart';

/// UpdateLmsAssignmentDto
///
/// Properties:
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
/// * [isPublished]
/// * [createdBy]
@BuiltValue()
abstract class UpdateLmsAssignmentDto
    implements Built<UpdateLmsAssignmentDto, UpdateLmsAssignmentDtoBuilder> {
  @BuiltValueField(wireName: r'course_id')
  String? get courseId;

  @BuiltValueField(wireName: r'course_offering_id')
  String? get courseOfferingId;

  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  @BuiltValueField(wireName: r'title')
  String? get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'instructions')
  String? get instructions;

  @BuiltValueField(wireName: r'max_score')
  num? get maxScore;

  @BuiltValueField(wireName: r'due_date')
  DateTime? get dueDate;

  @BuiltValueField(wireName: r'allow_late_submission')
  bool? get allowLateSubmission;

  @BuiltValueField(wireName: r'late_penalty_percent')
  num? get latePenaltyPercent;

  @BuiltValueField(wireName: r'is_published')
  bool? get isPublished;

  @BuiltValueField(wireName: r'created_by')
  String? get createdBy;

  UpdateLmsAssignmentDto._();

  factory UpdateLmsAssignmentDto([
    void updates(UpdateLmsAssignmentDtoBuilder b),
  ]) = _$UpdateLmsAssignmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateLmsAssignmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateLmsAssignmentDto> get serializer =>
      _$UpdateLmsAssignmentDtoSerializer();
}

class _$UpdateLmsAssignmentDtoSerializer
    implements PrimitiveSerializer<UpdateLmsAssignmentDto> {
  @override
  final Iterable<Type> types = const [
    UpdateLmsAssignmentDto,
    _$UpdateLmsAssignmentDto,
  ];

  @override
  final String wireName = r'UpdateLmsAssignmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateLmsAssignmentDto object, {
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
    if (object.maxScore != null) {
      yield r'max_score';
      yield serializers.serialize(
        object.maxScore,
        specifiedType: const FullType(num),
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
    UpdateLmsAssignmentDto object, {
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
    required UpdateLmsAssignmentDtoBuilder result,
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
  UpdateLmsAssignmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateLmsAssignmentDtoBuilder();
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
