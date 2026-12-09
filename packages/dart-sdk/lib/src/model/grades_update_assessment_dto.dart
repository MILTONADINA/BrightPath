//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grades_update_assessment_dto.g.dart';

/// GradesUpdateAssessmentDto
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
abstract class GradesUpdateAssessmentDto
    implements
        Built<GradesUpdateAssessmentDto, GradesUpdateAssessmentDtoBuilder> {
  /// Tenant ID (usually derived from JWT)
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Assessment name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Assessment type
  @BuiltValueField(wireName: r'type')
  GradesUpdateAssessmentDtoTypeEnum? get type;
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
  GradesUpdateAssessmentDtoStatusEnum? get status;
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

  GradesUpdateAssessmentDto._();

  factory GradesUpdateAssessmentDto([
    void updates(GradesUpdateAssessmentDtoBuilder b),
  ]) = _$GradesUpdateAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradesUpdateAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradesUpdateAssessmentDto> get serializer =>
      _$GradesUpdateAssessmentDtoSerializer();
}

class _$GradesUpdateAssessmentDtoSerializer
    implements PrimitiveSerializer<GradesUpdateAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    GradesUpdateAssessmentDto,
    _$GradesUpdateAssessmentDto,
  ];

  @override
  final String wireName = r'GradesUpdateAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradesUpdateAssessmentDto object, {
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
    if (object.type != null) {
      yield r'type';
      yield serializers.serialize(
        object.type,
        specifiedType: const FullType(GradesUpdateAssessmentDtoTypeEnum),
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
        specifiedType: const FullType(GradesUpdateAssessmentDtoStatusEnum),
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
    GradesUpdateAssessmentDto object, {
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
    required GradesUpdateAssessmentDtoBuilder result,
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
                      GradesUpdateAssessmentDtoTypeEnum,
                    ),
                  )
                  as GradesUpdateAssessmentDtoTypeEnum;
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
                      GradesUpdateAssessmentDtoStatusEnum,
                    ),
                  )
                  as GradesUpdateAssessmentDtoStatusEnum;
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
  GradesUpdateAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradesUpdateAssessmentDtoBuilder();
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

class GradesUpdateAssessmentDtoTypeEnum extends EnumClass {
  /// Assessment type
  @BuiltValueEnumConst(wireName: r'cat')
  static const GradesUpdateAssessmentDtoTypeEnum cat =
      _$gradesUpdateAssessmentDtoTypeEnum_cat;

  /// Assessment type
  @BuiltValueEnumConst(wireName: r'exam')
  static const GradesUpdateAssessmentDtoTypeEnum exam =
      _$gradesUpdateAssessmentDtoTypeEnum_exam;

  /// Assessment type
  @BuiltValueEnumConst(wireName: r'quiz')
  static const GradesUpdateAssessmentDtoTypeEnum quiz =
      _$gradesUpdateAssessmentDtoTypeEnum_quiz;

  /// Assessment type
  @BuiltValueEnumConst(wireName: r'assignment')
  static const GradesUpdateAssessmentDtoTypeEnum assignment =
      _$gradesUpdateAssessmentDtoTypeEnum_assignment;

  /// Assessment type
  @BuiltValueEnumConst(wireName: r'project')
  static const GradesUpdateAssessmentDtoTypeEnum project =
      _$gradesUpdateAssessmentDtoTypeEnum_project;

  static Serializer<GradesUpdateAssessmentDtoTypeEnum> get serializer =>
      _$gradesUpdateAssessmentDtoTypeEnumSerializer;

  const GradesUpdateAssessmentDtoTypeEnum._(String name) : super(name);

  static BuiltSet<GradesUpdateAssessmentDtoTypeEnum> get values =>
      _$gradesUpdateAssessmentDtoTypeEnumValues;
  static GradesUpdateAssessmentDtoTypeEnum valueOf(String name) =>
      _$gradesUpdateAssessmentDtoTypeEnumValueOf(name);
}

class GradesUpdateAssessmentDtoStatusEnum extends EnumClass {
  /// Initial status (draft|published only; verified/released are set via the role-gated approval chain)
  @BuiltValueEnumConst(wireName: r'draft')
  static const GradesUpdateAssessmentDtoStatusEnum draft =
      _$gradesUpdateAssessmentDtoStatusEnum_draft;

  /// Initial status (draft|published only; verified/released are set via the role-gated approval chain)
  @BuiltValueEnumConst(wireName: r'published')
  static const GradesUpdateAssessmentDtoStatusEnum published =
      _$gradesUpdateAssessmentDtoStatusEnum_published;

  static Serializer<GradesUpdateAssessmentDtoStatusEnum> get serializer =>
      _$gradesUpdateAssessmentDtoStatusEnumSerializer;

  const GradesUpdateAssessmentDtoStatusEnum._(String name) : super(name);

  static BuiltSet<GradesUpdateAssessmentDtoStatusEnum> get values =>
      _$gradesUpdateAssessmentDtoStatusEnumValues;
  static GradesUpdateAssessmentDtoStatusEnum valueOf(String name) =>
      _$gradesUpdateAssessmentDtoStatusEnumValueOf(name);
}
