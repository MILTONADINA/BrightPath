//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'teacher_grade_entry_dto.g.dart';

/// TeacherGradeEntryDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [marks] - Marks scored
/// * [grade] - Letter grade (e.g. A, B+)
@BuiltValue()
abstract class TeacherGradeEntryDto
    implements Built<TeacherGradeEntryDto, TeacherGradeEntryDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Marks scored
  @BuiltValueField(wireName: r'marks')
  num get marks;

  /// Letter grade (e.g. A, B+)
  @BuiltValueField(wireName: r'grade')
  String? get grade;

  TeacherGradeEntryDto._();

  factory TeacherGradeEntryDto([void updates(TeacherGradeEntryDtoBuilder b)]) =
      _$TeacherGradeEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TeacherGradeEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TeacherGradeEntryDto> get serializer =>
      _$TeacherGradeEntryDtoSerializer();
}

class _$TeacherGradeEntryDtoSerializer
    implements PrimitiveSerializer<TeacherGradeEntryDto> {
  @override
  final Iterable<Type> types = const [
    TeacherGradeEntryDto,
    _$TeacherGradeEntryDto,
  ];

  @override
  final String wireName = r'TeacherGradeEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TeacherGradeEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'marks';
    yield serializers.serialize(
      object.marks,
      specifiedType: const FullType(num),
    );
    if (object.grade != null) {
      yield r'grade';
      yield serializers.serialize(
        object.grade,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TeacherGradeEntryDto object, {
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
    required TeacherGradeEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'marks':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.marks = valueDes;
          break;
        case r'grade':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grade = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TeacherGradeEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TeacherGradeEntryDtoBuilder();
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
