//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_teacher_assessment_dto.g.dart';

/// CreateTeacherAssessmentDto
///
/// Properties:
/// * [title] - Assessment title
/// * [type] - Assessment type (e.g. quiz, exam, cat)
/// * [classId] - Class ID this assessment belongs to
/// * [subjectId] - Subject ID this assessment belongs to
/// * [date] - Assessment date (ISO 8601)
/// * [maxMarks] - Maximum marks for this assessment
/// * [termId] - Term ID this assessment belongs to
@BuiltValue()
abstract class CreateTeacherAssessmentDto
    implements
        Built<CreateTeacherAssessmentDto, CreateTeacherAssessmentDtoBuilder> {
  /// Assessment title
  @BuiltValueField(wireName: r'title')
  String get title;

  /// Assessment type (e.g. quiz, exam, cat)
  @BuiltValueField(wireName: r'type')
  String get type;

  /// Class ID this assessment belongs to
  @BuiltValueField(wireName: r'class_id')
  String get classId;

  /// Subject ID this assessment belongs to
  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  /// Assessment date (ISO 8601)
  @BuiltValueField(wireName: r'date')
  String? get date;

  /// Maximum marks for this assessment
  @BuiltValueField(wireName: r'max_marks')
  num? get maxMarks;

  /// Term ID this assessment belongs to
  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  CreateTeacherAssessmentDto._();

  factory CreateTeacherAssessmentDto([
    void updates(CreateTeacherAssessmentDtoBuilder b),
  ]) = _$CreateTeacherAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateTeacherAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateTeacherAssessmentDto> get serializer =>
      _$CreateTeacherAssessmentDtoSerializer();
}

class _$CreateTeacherAssessmentDtoSerializer
    implements PrimitiveSerializer<CreateTeacherAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    CreateTeacherAssessmentDto,
    _$CreateTeacherAssessmentDto,
  ];

  @override
  final String wireName = r'CreateTeacherAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateTeacherAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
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
    if (object.date != null) {
      yield r'date';
      yield serializers.serialize(
        object.date,
        specifiedType: const FullType(String),
      );
    }
    if (object.maxMarks != null) {
      yield r'max_marks';
      yield serializers.serialize(
        object.maxMarks,
        specifiedType: const FullType(num),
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
    CreateTeacherAssessmentDto object, {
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
    required CreateTeacherAssessmentDtoBuilder result,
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
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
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
        case r'date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.date = valueDes;
          break;
        case r'max_marks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.maxMarks = valueDes;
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
  CreateTeacherAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateTeacherAssessmentDtoBuilder();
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
