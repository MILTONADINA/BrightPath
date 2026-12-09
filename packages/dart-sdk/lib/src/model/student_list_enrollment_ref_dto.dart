//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/student_list_section_ref_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_list_enrollment_ref_dto.g.dart';

/// StudentListEnrollmentRefDto
///
/// Properties:
/// * [id]
/// * [termId]
/// * [classSections]
@BuiltValue()
abstract class StudentListEnrollmentRefDto
    implements
        Built<StudentListEnrollmentRefDto, StudentListEnrollmentRefDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  @BuiltValueField(wireName: r'class_sections')
  StudentListSectionRefDto get classSections;

  StudentListEnrollmentRefDto._();

  factory StudentListEnrollmentRefDto([
    void updates(StudentListEnrollmentRefDtoBuilder b),
  ]) = _$StudentListEnrollmentRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentListEnrollmentRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentListEnrollmentRefDto> get serializer =>
      _$StudentListEnrollmentRefDtoSerializer();
}

class _$StudentListEnrollmentRefDtoSerializer
    implements PrimitiveSerializer<StudentListEnrollmentRefDto> {
  @override
  final Iterable<Type> types = const [
    StudentListEnrollmentRefDto,
    _$StudentListEnrollmentRefDto,
  ];

  @override
  final String wireName = r'StudentListEnrollmentRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentListEnrollmentRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'term_id';
    yield object.termId == null
        ? null
        : serializers.serialize(
            object.termId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'class_sections';
    yield serializers.serialize(
      object.classSections,
      specifiedType: const FullType(StudentListSectionRefDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentListEnrollmentRefDto object, {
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
    required StudentListEnrollmentRefDtoBuilder result,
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
        case r'class_sections':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(StudentListSectionRefDto),
                  )
                  as StudentListSectionRefDto;
          result.classSections.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentListEnrollmentRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentListEnrollmentRefDtoBuilder();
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
