//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_roster_student_dto.g.dart';

/// AssessmentRosterStudentDto
///
/// Properties:
/// * [id]
/// * [studentId]
/// * [name]
/// * [admissionNumber]
/// * [marks]
/// * [grade]
@BuiltValue()
abstract class AssessmentRosterStudentDto
    implements
        Built<AssessmentRosterStudentDto, AssessmentRosterStudentDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'admission_number')
  String? get admissionNumber;

  @BuiltValueField(wireName: r'marks')
  num? get marks;

  @BuiltValueField(wireName: r'grade')
  String? get grade;

  AssessmentRosterStudentDto._();

  factory AssessmentRosterStudentDto([
    void updates(AssessmentRosterStudentDtoBuilder b),
  ]) = _$AssessmentRosterStudentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentRosterStudentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentRosterStudentDto> get serializer =>
      _$AssessmentRosterStudentDtoSerializer();
}

class _$AssessmentRosterStudentDtoSerializer
    implements PrimitiveSerializer<AssessmentRosterStudentDto> {
  @override
  final Iterable<Type> types = const [
    AssessmentRosterStudentDto,
    _$AssessmentRosterStudentDto,
  ];

  @override
  final String wireName = r'AssessmentRosterStudentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentRosterStudentDto object, {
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
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.admissionNumber != null) {
      yield r'admission_number';
      yield serializers.serialize(
        object.admissionNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.marks != null) {
      yield r'marks';
      yield serializers.serialize(
        object.marks,
        specifiedType: const FullType(num),
      );
    }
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
    AssessmentRosterStudentDto object, {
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
    required AssessmentRosterStudentDtoBuilder result,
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
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'admission_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.admissionNumber = valueDes;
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
  AssessmentRosterStudentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentRosterStudentDtoBuilder();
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
