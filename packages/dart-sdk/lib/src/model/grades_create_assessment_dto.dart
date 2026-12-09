//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grades_create_assessment_dto.g.dart';

/// GradesCreateAssessmentDto
///
/// Properties:
/// * [tenantId] - Tenant ID (usually derived from JWT)
/// * [name] - Assessment name
/// * [type] - Assessment type
/// * [weight] - Weight in final grade (0-100)
/// * [maxMarks] - Maximum possible marks
/// * [dueDate] - Due date
/// * [status] - Initial status (draft|published only; verified/released are set via the role-gated approval chain)
/// * [subjectId] - Subject ID
/// * [classSectionId] - Class section ID
/// * [classId] - Class ID
/// * [termId] - Term ID
@BuiltValue()
abstract class GradesCreateAssessmentDto
    implements
        Built<GradesCreateAssessmentDto, GradesCreateAssessmentDtoBuilder> {
  /// Tenant ID (usually derived from JWT)
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Assessment name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Assessment type
  @BuiltValueField(wireName: r'type')
  GradesCreateAssessmentDtoTypeEnum? get type;
  // enum typeEnum {  cat,  exam,  quiz,  assignment,  project,  };

  /// Weight in final grade (0-100)
  @BuiltValueField(wireName: r'weight')
  num? get weight;

  /// Maximum possible marks
  @BuiltValueField(wireName: r'max_marks')
  num? get maxMarks;

  /// Due date
  @BuiltValueField(wireName: r'due_date')
  String? get dueDate;

  /// Initial status (draft|published only; verified/released are set via the role-gated approval chain)
  @BuiltValueField(wireName: r'status')
  GradesCreateAssessmentDtoStatusEnum? get status;
  // enum statusEnum {  draft,  published,  };

  /// Subject ID
  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  /// Class section ID
  @BuiltValueField(wireName: r'class_section_id')
  String? get classSectionId;

  /// Class ID
  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  /// Term ID
  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  GradesCreateAssessmentDto._();

  factory GradesCreateAssessmentDto([
    void updates(GradesCreateAssessmentDtoBuilder b),
  ]) = _$GradesCreateAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradesCreateAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradesCreateAssessmentDto> get serializer =>
      _$GradesCreateAssessmentDtoSerializer();
}

class _$GradesCreateAssessmentDtoSerializer
    implements PrimitiveSerializer<GradesCreateAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    GradesCreateAssessmentDto,
    _$GradesCreateAssessmentDto,
  ];

  @override
  final String wireName = r'GradesCreateAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradesCreateAssessmentDto object, {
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
    if (object.type != null) {
      yield r'type';
      yield serializers.serialize(
        object.type,
        specifiedType: const FullType(GradesCreateAssessmentDtoTypeEnum),
      );
    }
    if (object.weight != null) {
      yield r'weight';
      yield serializers.serialize(
        object.weight,
        specifiedType: const FullType(num),
      );
    }
    if (object.maxMarks != null) {
      yield r'max_marks';
      yield serializers.serialize(
        object.maxMarks,
        specifiedType: const FullType(num),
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
        specifiedType: const FullType(GradesCreateAssessmentDtoStatusEnum),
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
    if (object.classId != null) {
      yield r'class_id';
      yield serializers.serialize(
        object.classId,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    GradesCreateAssessmentDto object, {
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
    required GradesCreateAssessmentDtoBuilder result,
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
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GradesCreateAssessmentDtoTypeEnum,
                    ),
                  )
                  as GradesCreateAssessmentDtoTypeEnum;
          result.type = valueDes;
          break;
        case r'weight':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.weight = valueDes;
          break;
        case r'max_marks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxMarks = valueDes;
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
                      GradesCreateAssessmentDtoStatusEnum,
                    ),
                  )
                  as GradesCreateAssessmentDtoStatusEnum;
          result.status = valueDes;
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
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradesCreateAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradesCreateAssessmentDtoBuilder();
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

class GradesCreateAssessmentDtoTypeEnum extends EnumClass {
  /// Assessment type
  @BuiltValueEnumConst(wireName: r'cat')
  static const GradesCreateAssessmentDtoTypeEnum cat =
      _$gradesCreateAssessmentDtoTypeEnum_cat;

  /// Assessment type
  @BuiltValueEnumConst(wireName: r'exam')
  static const GradesCreateAssessmentDtoTypeEnum exam =
      _$gradesCreateAssessmentDtoTypeEnum_exam;

  /// Assessment type
  @BuiltValueEnumConst(wireName: r'quiz')
  static const GradesCreateAssessmentDtoTypeEnum quiz =
      _$gradesCreateAssessmentDtoTypeEnum_quiz;

  /// Assessment type
  @BuiltValueEnumConst(wireName: r'assignment')
  static const GradesCreateAssessmentDtoTypeEnum assignment =
      _$gradesCreateAssessmentDtoTypeEnum_assignment;

  /// Assessment type
  @BuiltValueEnumConst(wireName: r'project')
  static const GradesCreateAssessmentDtoTypeEnum project =
      _$gradesCreateAssessmentDtoTypeEnum_project;

  static Serializer<GradesCreateAssessmentDtoTypeEnum> get serializer =>
      _$gradesCreateAssessmentDtoTypeEnumSerializer;

  const GradesCreateAssessmentDtoTypeEnum._(String name) : super(name);

  static BuiltSet<GradesCreateAssessmentDtoTypeEnum> get values =>
      _$gradesCreateAssessmentDtoTypeEnumValues;
  static GradesCreateAssessmentDtoTypeEnum valueOf(String name) =>
      _$gradesCreateAssessmentDtoTypeEnumValueOf(name);
}

class GradesCreateAssessmentDtoStatusEnum extends EnumClass {
  /// Initial status (draft|published only; verified/released are set via the role-gated approval chain)
  @BuiltValueEnumConst(wireName: r'draft')
  static const GradesCreateAssessmentDtoStatusEnum draft =
      _$gradesCreateAssessmentDtoStatusEnum_draft;

  /// Initial status (draft|published only; verified/released are set via the role-gated approval chain)
  @BuiltValueEnumConst(wireName: r'published')
  static const GradesCreateAssessmentDtoStatusEnum published =
      _$gradesCreateAssessmentDtoStatusEnum_published;

  static Serializer<GradesCreateAssessmentDtoStatusEnum> get serializer =>
      _$gradesCreateAssessmentDtoStatusEnumSerializer;

  const GradesCreateAssessmentDtoStatusEnum._(String name) : super(name);

  static BuiltSet<GradesCreateAssessmentDtoStatusEnum> get values =>
      _$gradesCreateAssessmentDtoStatusEnumValues;
  static GradesCreateAssessmentDtoStatusEnum valueOf(String name) =>
      _$gradesCreateAssessmentDtoStatusEnumValueOf(name);
}
