//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grades_workflow_row_dto.g.dart';

/// GradesWorkflowRowDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [type]
/// * [status]
/// * [workflowStatus]
/// * [isPublished]
/// * [maxMarks]
/// * [dueDate]
/// * [createdAt]
/// * [subjectName]
/// * [className]
/// * [termName]
@BuiltValue()
abstract class GradesWorkflowRowDto
    implements Built<GradesWorkflowRowDto, GradesWorkflowRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'type')
  String get type;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'workflow_status')
  String get workflowStatus;

  @BuiltValueField(wireName: r'is_published')
  bool get isPublished;

  @BuiltValueField(wireName: r'max_marks')
  num get maxMarks;

  @BuiltValueField(wireName: r'due_date')
  DateTime? get dueDate;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'subject_name')
  String? get subjectName;

  @BuiltValueField(wireName: r'class_name')
  String? get className;

  @BuiltValueField(wireName: r'term_name')
  String? get termName;

  GradesWorkflowRowDto._();

  factory GradesWorkflowRowDto([void updates(GradesWorkflowRowDtoBuilder b)]) =
      _$GradesWorkflowRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradesWorkflowRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradesWorkflowRowDto> get serializer =>
      _$GradesWorkflowRowDtoSerializer();
}

class _$GradesWorkflowRowDtoSerializer
    implements PrimitiveSerializer<GradesWorkflowRowDto> {
  @override
  final Iterable<Type> types = const [
    GradesWorkflowRowDto,
    _$GradesWorkflowRowDto,
  ];

  @override
  final String wireName = r'GradesWorkflowRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradesWorkflowRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'workflow_status';
    yield serializers.serialize(
      object.workflowStatus,
      specifiedType: const FullType(String),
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
    yield r'subject_name';
    yield object.subjectName == null
        ? null
        : serializers.serialize(
            object.subjectName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'class_name';
    yield object.className == null
        ? null
        : serializers.serialize(
            object.className,
            specifiedType: const FullType.nullable(String),
          );
    yield r'term_name';
    yield object.termName == null
        ? null
        : serializers.serialize(
            object.termName,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradesWorkflowRowDto object, {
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
    required GradesWorkflowRowDtoBuilder result,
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
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'workflow_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
        case r'subject_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.subjectName = valueDes;
          break;
        case r'class_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.className = valueDes;
          break;
        case r'term_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.termName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradesWorkflowRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradesWorkflowRowDtoBuilder();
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
