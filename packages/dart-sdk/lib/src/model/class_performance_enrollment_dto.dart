//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/class_performance_student_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_performance_enrollment_dto.g.dart';

/// ClassPerformanceEnrollmentDto
///
/// Properties:
/// * [id]
/// * [studentId]
/// * [students]
@BuiltValue()
abstract class ClassPerformanceEnrollmentDto
    implements
        Built<
          ClassPerformanceEnrollmentDto,
          ClassPerformanceEnrollmentDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'students')
  ClassPerformanceStudentDto get students;

  ClassPerformanceEnrollmentDto._();

  factory ClassPerformanceEnrollmentDto([
    void updates(ClassPerformanceEnrollmentDtoBuilder b),
  ]) = _$ClassPerformanceEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassPerformanceEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassPerformanceEnrollmentDto> get serializer =>
      _$ClassPerformanceEnrollmentDtoSerializer();
}

class _$ClassPerformanceEnrollmentDtoSerializer
    implements PrimitiveSerializer<ClassPerformanceEnrollmentDto> {
  @override
  final Iterable<Type> types = const [
    ClassPerformanceEnrollmentDto,
    _$ClassPerformanceEnrollmentDto,
  ];

  @override
  final String wireName = r'ClassPerformanceEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassPerformanceEnrollmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(ClassPerformanceStudentDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassPerformanceEnrollmentDto object, {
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
    required ClassPerformanceEnrollmentDtoBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'students':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ClassPerformanceStudentDto),
                  )
                  as ClassPerformanceStudentDto;
          result.students.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClassPerformanceEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassPerformanceEnrollmentDtoBuilder();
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
