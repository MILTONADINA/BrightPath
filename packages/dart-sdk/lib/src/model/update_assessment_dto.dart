//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_assessment_dto.g.dart';

/// UpdateAssessmentDto
///
/// Properties:
/// * [tenantId] - Tenant identifier (ignored; resolved server-side)
/// * [name] - Assessment name
/// * [description] - Assessment description
/// * [type] - Type of assessment
/// * [subjectId] - Subject identifier
/// * [classSectionId] - Class section identifier
/// * [termId] - Term identifier
/// * [courseId] - Course identifier
/// * [totalMarks] - Total marks for the assessment
/// * [weight] - Weight of assessment in final grade
/// * [passingMarks] - Passing mark
/// * [date] - Assessment date in ISO 8601 format
/// * [dueDate] - Due date in ISO 8601 format
/// * [status] - Assessment status
@BuiltValue()
abstract class UpdateAssessmentDto
    implements Built<UpdateAssessmentDto, UpdateAssessmentDtoBuilder> {
  /// Tenant identifier (ignored; resolved server-side)
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Assessment name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Assessment description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Type of assessment
  @BuiltValueField(wireName: r'type')
  UpdateAssessmentDtoTypeEnum? get type;
  // enum typeEnum {  exam,  quiz,  assignment,  project,  cat,  midterm,  final,  };

  /// Subject identifier
  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  /// Class section identifier
  @BuiltValueField(wireName: r'class_section_id')
  String? get classSectionId;

  /// Term identifier
  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  /// Course identifier
  @BuiltValueField(wireName: r'course_id')
  String? get courseId;

  /// Total marks for the assessment
  @BuiltValueField(wireName: r'total_marks')
  num? get totalMarks;

  /// Weight of assessment in final grade
  @BuiltValueField(wireName: r'weight')
  num? get weight;

  /// Passing mark
  @BuiltValueField(wireName: r'passing_marks')
  num? get passingMarks;

  /// Assessment date in ISO 8601 format
  @BuiltValueField(wireName: r'date')
  String? get date;

  /// Due date in ISO 8601 format
  @BuiltValueField(wireName: r'due_date')
  String? get dueDate;

  /// Assessment status
  @BuiltValueField(wireName: r'status')
  UpdateAssessmentDtoStatusEnum? get status;
  // enum statusEnum {  draft,  published,  submitted,  verified,  released,  };

  UpdateAssessmentDto._();

  factory UpdateAssessmentDto([void updates(UpdateAssessmentDtoBuilder b)]) =
      _$UpdateAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateAssessmentDto> get serializer =>
      _$UpdateAssessmentDtoSerializer();
}

class _$UpdateAssessmentDtoSerializer
    implements PrimitiveSerializer<UpdateAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    UpdateAssessmentDto,
    _$UpdateAssessmentDto,
  ];

  @override
  final String wireName = r'UpdateAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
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
    if (object.type != null) {
      yield r'type';
      yield serializers.serialize(
        object.type,
        specifiedType: const FullType(UpdateAssessmentDtoTypeEnum),
      );
    }
    if (object.subjectId != null) {
      yield r'subject_id';
      yield serializers.serialize(
        object.subjectId,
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
    if (object.termId != null) {
      yield r'term_id';
      yield serializers.serialize(
        object.termId,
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
    if (object.totalMarks != null) {
      yield r'total_marks';
      yield serializers.serialize(
        object.totalMarks,
        specifiedType: const FullType(num),
      );
    }
    if (object.weight != null) {
      yield r'weight';
      yield serializers.serialize(
        object.weight,
        specifiedType: const FullType(num),
      );
    }
    if (object.passingMarks != null) {
      yield r'passing_marks';
      yield serializers.serialize(
        object.passingMarks,
        specifiedType: const FullType(num),
      );
    }
    if (object.date != null) {
      yield r'date';
      yield serializers.serialize(
        object.date,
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
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(UpdateAssessmentDtoStatusEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateAssessmentDto object, {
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
    required UpdateAssessmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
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
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(UpdateAssessmentDtoTypeEnum),
                  )
                  as UpdateAssessmentDtoTypeEnum;
          result.type = valueDes;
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
        case r'class_section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classSectionId = valueDes;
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
        case r'course_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseId = valueDes;
          break;
        case r'total_marks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalMarks = valueDes;
          break;
        case r'weight':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.weight = valueDes;
          break;
        case r'passing_marks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.passingMarks = valueDes;
          break;
        case r'date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.date = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateAssessmentDtoStatusEnum,
                    ),
                  )
                  as UpdateAssessmentDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateAssessmentDtoBuilder();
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

class UpdateAssessmentDtoTypeEnum extends EnumClass {
  /// Type of assessment
  @BuiltValueEnumConst(wireName: r'exam')
  static const UpdateAssessmentDtoTypeEnum exam =
      _$updateAssessmentDtoTypeEnum_exam;

  /// Type of assessment
  @BuiltValueEnumConst(wireName: r'quiz')
  static const UpdateAssessmentDtoTypeEnum quiz =
      _$updateAssessmentDtoTypeEnum_quiz;

  /// Type of assessment
  @BuiltValueEnumConst(wireName: r'assignment')
  static const UpdateAssessmentDtoTypeEnum assignment =
      _$updateAssessmentDtoTypeEnum_assignment;

  /// Type of assessment
  @BuiltValueEnumConst(wireName: r'project')
  static const UpdateAssessmentDtoTypeEnum project =
      _$updateAssessmentDtoTypeEnum_project;

  /// Type of assessment
  @BuiltValueEnumConst(wireName: r'cat')
  static const UpdateAssessmentDtoTypeEnum cat =
      _$updateAssessmentDtoTypeEnum_cat;

  /// Type of assessment
  @BuiltValueEnumConst(wireName: r'midterm')
  static const UpdateAssessmentDtoTypeEnum midterm =
      _$updateAssessmentDtoTypeEnum_midterm;

  /// Type of assessment
  @BuiltValueEnumConst(wireName: r'final')
  static const UpdateAssessmentDtoTypeEnum final_ =
      _$updateAssessmentDtoTypeEnum_final_;

  static Serializer<UpdateAssessmentDtoTypeEnum> get serializer =>
      _$updateAssessmentDtoTypeEnumSerializer;

  const UpdateAssessmentDtoTypeEnum._(String name) : super(name);

  static BuiltSet<UpdateAssessmentDtoTypeEnum> get values =>
      _$updateAssessmentDtoTypeEnumValues;
  static UpdateAssessmentDtoTypeEnum valueOf(String name) =>
      _$updateAssessmentDtoTypeEnumValueOf(name);
}

class UpdateAssessmentDtoStatusEnum extends EnumClass {
  /// Assessment status
  @BuiltValueEnumConst(wireName: r'draft')
  static const UpdateAssessmentDtoStatusEnum draft =
      _$updateAssessmentDtoStatusEnum_draft;

  /// Assessment status
  @BuiltValueEnumConst(wireName: r'published')
  static const UpdateAssessmentDtoStatusEnum published =
      _$updateAssessmentDtoStatusEnum_published;

  /// Assessment status
  @BuiltValueEnumConst(wireName: r'submitted')
  static const UpdateAssessmentDtoStatusEnum submitted =
      _$updateAssessmentDtoStatusEnum_submitted;

  /// Assessment status
  @BuiltValueEnumConst(wireName: r'verified')
  static const UpdateAssessmentDtoStatusEnum verified =
      _$updateAssessmentDtoStatusEnum_verified;

  /// Assessment status
  @BuiltValueEnumConst(wireName: r'released')
  static const UpdateAssessmentDtoStatusEnum released =
      _$updateAssessmentDtoStatusEnum_released;

  static Serializer<UpdateAssessmentDtoStatusEnum> get serializer =>
      _$updateAssessmentDtoStatusEnumSerializer;

  const UpdateAssessmentDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateAssessmentDtoStatusEnum> get values =>
      _$updateAssessmentDtoStatusEnumValues;
  static UpdateAssessmentDtoStatusEnum valueOf(String name) =>
      _$updateAssessmentDtoStatusEnumValueOf(name);
}
