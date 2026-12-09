//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_primary_homework_dto.g.dart';

/// CreatePrimaryHomeworkDto
///
/// Properties:
/// * [classId] - Class this homework is assigned to
/// * [subjectId] - Subject this homework belongs to
/// * [title] - Homework title
/// * [description] - Homework description
/// * [dueDate] - Due date (ISO 8601)
/// * [maxPoints] - Maximum points (maps to lms_assignments.max_score)
/// * [assignedDate] - Ignored — assignment date defaults to now()
/// * [estimatedMinutes] - Ignored — no estimated_minutes column
/// * [status] - Ignored — status is derived from due_date on read
/// * [assignedBy] - Ignored — derived server-side from the JWT
@BuiltValue()
abstract class CreatePrimaryHomeworkDto
    implements
        Built<CreatePrimaryHomeworkDto, CreatePrimaryHomeworkDtoBuilder> {
  /// Class this homework is assigned to
  @BuiltValueField(wireName: r'class_id')
  String get classId;

  /// Subject this homework belongs to
  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  /// Homework title
  @BuiltValueField(wireName: r'title')
  String get title;

  /// Homework description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Due date (ISO 8601)
  @BuiltValueField(wireName: r'due_date')
  String? get dueDate;

  /// Maximum points (maps to lms_assignments.max_score)
  @BuiltValueField(wireName: r'max_points')
  num? get maxPoints;

  /// Ignored — assignment date defaults to now()
  @BuiltValueField(wireName: r'assigned_date')
  String? get assignedDate;

  /// Ignored — no estimated_minutes column
  @BuiltValueField(wireName: r'estimated_minutes')
  num? get estimatedMinutes;

  /// Ignored — status is derived from due_date on read
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Ignored — derived server-side from the JWT
  @BuiltValueField(wireName: r'assigned_by')
  String? get assignedBy;

  CreatePrimaryHomeworkDto._();

  factory CreatePrimaryHomeworkDto([
    void updates(CreatePrimaryHomeworkDtoBuilder b),
  ]) = _$CreatePrimaryHomeworkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePrimaryHomeworkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePrimaryHomeworkDto> get serializer =>
      _$CreatePrimaryHomeworkDtoSerializer();
}

class _$CreatePrimaryHomeworkDtoSerializer
    implements PrimitiveSerializer<CreatePrimaryHomeworkDto> {
  @override
  final Iterable<Type> types = const [
    CreatePrimaryHomeworkDto,
    _$CreatePrimaryHomeworkDto,
  ];

  @override
  final String wireName = r'CreatePrimaryHomeworkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePrimaryHomeworkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'class_id';
    yield serializers.serialize(
      object.classId,
      specifiedType: const FullType(String),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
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
    if (object.maxPoints != null) {
      yield r'max_points';
      yield serializers.serialize(
        object.maxPoints,
        specifiedType: const FullType(num),
      );
    }
    if (object.assignedDate != null) {
      yield r'assigned_date';
      yield serializers.serialize(
        object.assignedDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.estimatedMinutes != null) {
      yield r'estimated_minutes';
      yield serializers.serialize(
        object.estimatedMinutes,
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
    if (object.assignedBy != null) {
      yield r'assigned_by';
      yield serializers.serialize(
        object.assignedBy,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePrimaryHomeworkDto object, {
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
    required CreatePrimaryHomeworkDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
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
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dueDate = valueDes;
          break;
        case r'max_points':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxPoints = valueDes;
          break;
        case r'assigned_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignedDate = valueDes;
          break;
        case r'estimated_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.estimatedMinutes = valueDes;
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
        case r'assigned_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePrimaryHomeworkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePrimaryHomeworkDtoBuilder();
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
