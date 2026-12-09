//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/student_grades_detailed_meta_dto.dart';
import 'package:brightpath_api/src/model/student_grade_detailed_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_grades_detailed_response_dto.g.dart';

/// StudentGradesDetailedResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class StudentGradesDetailedResponseDto
    implements
        Built<
          StudentGradesDetailedResponseDto,
          StudentGradesDetailedResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<StudentGradeDetailedDto> get data;

  @BuiltValueField(wireName: r'meta')
  StudentGradesDetailedMetaDto get meta;

  StudentGradesDetailedResponseDto._();

  factory StudentGradesDetailedResponseDto([
    void updates(StudentGradesDetailedResponseDtoBuilder b),
  ]) = _$StudentGradesDetailedResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentGradesDetailedResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentGradesDetailedResponseDto> get serializer =>
      _$StudentGradesDetailedResponseDtoSerializer();
}

class _$StudentGradesDetailedResponseDtoSerializer
    implements PrimitiveSerializer<StudentGradesDetailedResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentGradesDetailedResponseDto,
    _$StudentGradesDetailedResponseDto,
  ];

  @override
  final String wireName = r'StudentGradesDetailedResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentGradesDetailedResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(StudentGradeDetailedDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(StudentGradesDetailedMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentGradesDetailedResponseDto object, {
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
    required StudentGradesDetailedResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StudentGradeDetailedDto),
                    ]),
                  )
                  as BuiltList<StudentGradeDetailedDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(StudentGradesDetailedMetaDto),
                  )
                  as StudentGradesDetailedMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentGradesDetailedResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentGradesDetailedResponseDtoBuilder();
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
