//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grades_assessment_row_dto.g.dart';

/// GradesAssessmentRowDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [name]
/// * [type]
/// * [status]
/// * [workflowStatus]
/// * [isPublished]
/// * [maxMarks]
/// * [weight]
/// * [termId]
/// * [classSectionId]
/// * [subjectId]
/// * [dueDate]
/// * [createdAt]
@BuiltValue()
abstract class GradesAssessmentRowDto
    implements Built<GradesAssessmentRowDto, GradesAssessmentRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'type')
  String get type;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'workflow_status')
  String? get workflowStatus;

  @BuiltValueField(wireName: r'is_published')
  bool get isPublished;

  @BuiltValueField(wireName: r'max_marks')
  num get maxMarks;

  @BuiltValueField(wireName: r'weight')
  String? get weight;

  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  @BuiltValueField(wireName: r'class_section_id')
  String? get classSectionId;

  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  @BuiltValueField(wireName: r'due_date')
  DateTime? get dueDate;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  GradesAssessmentRowDto._();

  factory GradesAssessmentRowDto([
    void updates(GradesAssessmentRowDtoBuilder b),
  ]) = _$GradesAssessmentRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradesAssessmentRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradesAssessmentRowDto> get serializer =>
      _$GradesAssessmentRowDtoSerializer();
}

class _$GradesAssessmentRowDtoSerializer
    implements PrimitiveSerializer<GradesAssessmentRowDto> {
  @override
  final Iterable<Type> types = const [
    GradesAssessmentRowDto,
    _$GradesAssessmentRowDto,
  ];

  @override
  final String wireName = r'GradesAssessmentRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradesAssessmentRowDto object, {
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
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'workflow_status';
    yield object.workflowStatus == null
        ? null
        : serializers.serialize(
            object.workflowStatus,
            specifiedType: const FullType.nullable(String),
          );
    yield r'is_published';
    yield serializers.serialize(
      object.isPublished,
      specifiedType: const FullType(bool),
    );
    yield r'max_marks';
    yield serializers.serialize(
      object.maxMarks,
      specifiedType: const FullType(num),
    );
    yield r'weight';
    yield object.weight == null
        ? null
        : serializers.serialize(
            object.weight,
            specifiedType: const FullType.nullable(String),
          );
    yield r'term_id';
    yield object.termId == null
        ? null
        : serializers.serialize(
            object.termId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'class_section_id';
    yield object.classSectionId == null
        ? null
        : serializers.serialize(
            object.classSectionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'subject_id';
    yield object.subjectId == null
        ? null
        : serializers.serialize(
            object.subjectId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'due_date';
    yield object.dueDate == null
        ? null
        : serializers.serialize(
            object.dueDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradesAssessmentRowDto object, {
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
    required GradesAssessmentRowDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'workflow_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.workflowStatus = valueDes;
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
        case r'max_marks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxMarks = valueDes;
          break;
        case r'weight':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.weight = valueDes;
          break;
        case r'term_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.termId = valueDes;
          break;
        case r'class_section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.classSectionId = valueDes;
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
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.dueDate = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradesAssessmentRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradesAssessmentRowDtoBuilder();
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
