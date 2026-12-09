//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_assessment_dto.g.dart';

/// CreateAssessmentDto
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
/// * [status] - Initial assessment status (draft|published only; verified/released are set via the role-gated approval chain)
@BuiltValue()
abstract class CreateAssessmentDto
    implements Built<CreateAssessmentDto, CreateAssessmentDtoBuilder> {
  /// Tenant identifier (ignored; resolved server-side)
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Assessment name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Assessment description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Type of assessment
  @BuiltValueField(wireName: r'type')
  CreateAssessmentDtoTypeEnum get type;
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

  /// Initial assessment status (draft|published only; verified/released are set via the role-gated approval chain)
  @BuiltValueField(wireName: r'status')
  CreateAssessmentDtoStatusEnum? get status;
  // enum statusEnum {  draft,  published,  };

  CreateAssessmentDto._();

  factory CreateAssessmentDto([void updates(CreateAssessmentDtoBuilder b)]) =
      _$CreateAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAssessmentDto> get serializer =>
      _$CreateAssessmentDtoSerializer();
}

class _$CreateAssessmentDtoSerializer
    implements PrimitiveSerializer<CreateAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    CreateAssessmentDto,
    _$CreateAssessmentDto,
  ];

  @override
  final String wireName = r'CreateAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(CreateAssessmentDtoTypeEnum),
    );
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
        specifiedType: const FullType(CreateAssessmentDtoStatusEnum),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateAssessmentDto object, {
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
    required CreateAssessmentDtoBuilder result,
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
                    specifiedType: const FullType(CreateAssessmentDtoTypeEnum),
                  )
                  as CreateAssessmentDtoTypeEnum;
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
                      CreateAssessmentDtoStatusEnum,
                    ),
                  )
                  as CreateAssessmentDtoStatusEnum;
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
  CreateAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateAssessmentDtoBuilder();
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

class CreateAssessmentDtoTypeEnum extends EnumClass {
  /// Type of assessment
  @BuiltValueEnumConst(wireName: r'exam')
  static const CreateAssessmentDtoTypeEnum exam =
      _$createAssessmentDtoTypeEnum_exam;

  /// Type of assessment
  @BuiltValueEnumConst(wireName: r'quiz')
  static const CreateAssessmentDtoTypeEnum quiz =
      _$createAssessmentDtoTypeEnum_quiz;

  /// Type of assessment
  @BuiltValueEnumConst(wireName: r'assignment')
  static const CreateAssessmentDtoTypeEnum assignment =
      _$createAssessmentDtoTypeEnum_assignment;

  /// Type of assessment
  @BuiltValueEnumConst(wireName: r'project')
  static const CreateAssessmentDtoTypeEnum project =
      _$createAssessmentDtoTypeEnum_project;

  /// Type of assessment
  @BuiltValueEnumConst(wireName: r'cat')
  static const CreateAssessmentDtoTypeEnum cat =
      _$createAssessmentDtoTypeEnum_cat;

  /// Type of assessment
  @BuiltValueEnumConst(wireName: r'midterm')
  static const CreateAssessmentDtoTypeEnum midterm =
      _$createAssessmentDtoTypeEnum_midterm;

  /// Type of assessment
  @BuiltValueEnumConst(wireName: r'final')
  static const CreateAssessmentDtoTypeEnum final_ =
      _$createAssessmentDtoTypeEnum_final_;

  static Serializer<CreateAssessmentDtoTypeEnum> get serializer =>
      _$createAssessmentDtoTypeEnumSerializer;

  const CreateAssessmentDtoTypeEnum._(String name) : super(name);

  static BuiltSet<CreateAssessmentDtoTypeEnum> get values =>
      _$createAssessmentDtoTypeEnumValues;
  static CreateAssessmentDtoTypeEnum valueOf(String name) =>
      _$createAssessmentDtoTypeEnumValueOf(name);
}

class CreateAssessmentDtoStatusEnum extends EnumClass {
  /// Initial assessment status (draft|published only; verified/released are set via the role-gated approval chain)
  @BuiltValueEnumConst(wireName: r'draft')
  static const CreateAssessmentDtoStatusEnum draft =
      _$createAssessmentDtoStatusEnum_draft;

  /// Initial assessment status (draft|published only; verified/released are set via the role-gated approval chain)
  @BuiltValueEnumConst(wireName: r'published')
  static const CreateAssessmentDtoStatusEnum published =
      _$createAssessmentDtoStatusEnum_published;

  static Serializer<CreateAssessmentDtoStatusEnum> get serializer =>
      _$createAssessmentDtoStatusEnumSerializer;

  const CreateAssessmentDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CreateAssessmentDtoStatusEnum> get values =>
      _$createAssessmentDtoStatusEnumValues;
  static CreateAssessmentDtoStatusEnum valueOf(String name) =>
      _$createAssessmentDtoStatusEnumValueOf(name);
}
