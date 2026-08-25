//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_exam_registration_dto.g.dart';

/// CreateExamRegistrationDto
///
/// Properties:
/// * [examPeriodId] - Exam period
/// * [courseRegistrationId] - Course registration
/// * [studentId] - Student
/// * [status] - Status
@BuiltValue()
abstract class CreateExamRegistrationDto
    implements
        Built<CreateExamRegistrationDto, CreateExamRegistrationDtoBuilder> {
  /// Exam period
  @BuiltValueField(wireName: r'exam_period_id')
  String get examPeriodId;

  /// Course registration
  @BuiltValueField(wireName: r'course_registration_id')
  String get courseRegistrationId;

  /// Student
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  /// Status
  @BuiltValueField(wireName: r'status')
  String? get status;

  CreateExamRegistrationDto._();

  factory CreateExamRegistrationDto([
    void updates(CreateExamRegistrationDtoBuilder b),
  ]) = _$CreateExamRegistrationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateExamRegistrationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateExamRegistrationDto> get serializer =>
      _$CreateExamRegistrationDtoSerializer();
}

class _$CreateExamRegistrationDtoSerializer
    implements PrimitiveSerializer<CreateExamRegistrationDto> {
  @override
  final Iterable<Type> types = const [
    CreateExamRegistrationDto,
    _$CreateExamRegistrationDto,
  ];

  @override
  final String wireName = r'CreateExamRegistrationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateExamRegistrationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exam_period_id';
    yield serializers.serialize(
      object.examPeriodId,
      specifiedType: const FullType(String),
    );
    yield r'course_registration_id';
    yield serializers.serialize(
      object.courseRegistrationId,
      specifiedType: const FullType(String),
    );
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateExamRegistrationDto object, {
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
    required CreateExamRegistrationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'exam_period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examPeriodId = valueDes;
          break;
        case r'course_registration_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.courseRegistrationId = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  CreateExamRegistrationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateExamRegistrationDtoBuilder();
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
