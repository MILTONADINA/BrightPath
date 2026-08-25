//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_homework_dto.g.dart';

/// CreateHomeworkDto
///
/// Properties:
/// * [title] - Homework title
/// * [description] - Homework description
/// * [classId] - Class ID this homework is assigned to
/// * [subjectId] - Subject ID this homework belongs to
/// * [dueDate] - Due date (ISO 8601)
@BuiltValue()
abstract class CreateHomeworkDto
    implements Built<CreateHomeworkDto, CreateHomeworkDtoBuilder> {
  /// Homework title
  @BuiltValueField(wireName: r'title')
  String get title;

  /// Homework description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Class ID this homework is assigned to
  @BuiltValueField(wireName: r'class_id')
  String get classId;

  /// Subject ID this homework belongs to
  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  /// Due date (ISO 8601)
  @BuiltValueField(wireName: r'due_date')
  String? get dueDate;

  CreateHomeworkDto._();

  factory CreateHomeworkDto([void updates(CreateHomeworkDtoBuilder b)]) =
      _$CreateHomeworkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateHomeworkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateHomeworkDto> get serializer =>
      _$CreateHomeworkDtoSerializer();
}

class _$CreateHomeworkDtoSerializer
    implements PrimitiveSerializer<CreateHomeworkDto> {
  @override
  final Iterable<Type> types = const [CreateHomeworkDto, _$CreateHomeworkDto];

  @override
  final String wireName = r'CreateHomeworkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateHomeworkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    if (object.dueDate != null) {
      yield r'due_date';
      yield serializers.serialize(
        object.dueDate,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateHomeworkDto object, {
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
    required CreateHomeworkDtoBuilder result,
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
        case r'due_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dueDate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateHomeworkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateHomeworkDtoBuilder();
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
