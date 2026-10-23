//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/id_keyset_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/student_course_enrollment_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_course_enrollment_row_page.g.dart';

/// StudentCourseEnrollmentRowPage
///
/// Properties:
/// * [data] - Rows ordered by id ascending
/// * [meta]
@BuiltValue()
abstract class StudentCourseEnrollmentRowPage
    implements
        Built<
          StudentCourseEnrollmentRowPage,
          StudentCourseEnrollmentRowPageBuilder
        > {
  /// Rows ordered by id ascending
  @BuiltValueField(wireName: r'data')
  BuiltList<StudentCourseEnrollmentRowDto> get data;

  @BuiltValueField(wireName: r'meta')
  IdKeysetPageMetaDto get meta;

  StudentCourseEnrollmentRowPage._();

  factory StudentCourseEnrollmentRowPage([
    void updates(StudentCourseEnrollmentRowPageBuilder b),
  ]) = _$StudentCourseEnrollmentRowPage;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentCourseEnrollmentRowPageBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentCourseEnrollmentRowPage> get serializer =>
      _$StudentCourseEnrollmentRowPageSerializer();
}

class _$StudentCourseEnrollmentRowPageSerializer
    implements PrimitiveSerializer<StudentCourseEnrollmentRowPage> {
  @override
  final Iterable<Type> types = const [
    StudentCourseEnrollmentRowPage,
    _$StudentCourseEnrollmentRowPage,
  ];

  @override
  final String wireName = r'StudentCourseEnrollmentRowPage';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentCourseEnrollmentRowPage object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(StudentCourseEnrollmentRowDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(IdKeysetPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentCourseEnrollmentRowPage object, {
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
    required StudentCourseEnrollmentRowPageBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(StudentCourseEnrollmentRowDto),
            ]),
          ) as BuiltList<StudentCourseEnrollmentRowDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(IdKeysetPageMetaDto),
          ) as IdKeysetPageMetaDto;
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
  StudentCourseEnrollmentRowPage deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentCourseEnrollmentRowPageBuilder();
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
