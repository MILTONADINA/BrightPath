//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/student_course_enrollment_row_page.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'subjects_enrollments_controller_get_student_enrollments200_response.g.dart';

/// SubjectsEnrollmentsControllerGetStudentEnrollments200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class SubjectsEnrollmentsControllerGetStudentEnrollments200Response
    implements
        Built<
          SubjectsEnrollmentsControllerGetStudentEnrollments200Response,
          SubjectsEnrollmentsControllerGetStudentEnrollments200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  StudentCourseEnrollmentRowPage get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  SubjectsEnrollmentsControllerGetStudentEnrollments200Response._();

  factory SubjectsEnrollmentsControllerGetStudentEnrollments200Response([
    void updates(
      SubjectsEnrollmentsControllerGetStudentEnrollments200ResponseBuilder b,
    ),
  ]) = _$SubjectsEnrollmentsControllerGetStudentEnrollments200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    SubjectsEnrollmentsControllerGetStudentEnrollments200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    SubjectsEnrollmentsControllerGetStudentEnrollments200Response
  >
  get serializer =>
      _$SubjectsEnrollmentsControllerGetStudentEnrollments200ResponseSerializer();
}

class _$SubjectsEnrollmentsControllerGetStudentEnrollments200ResponseSerializer
    implements
        PrimitiveSerializer<
          SubjectsEnrollmentsControllerGetStudentEnrollments200Response
        > {
  @override
  final Iterable<Type> types = const [
    SubjectsEnrollmentsControllerGetStudentEnrollments200Response,
    _$SubjectsEnrollmentsControllerGetStudentEnrollments200Response,
  ];

  @override
  final String wireName =
      r'SubjectsEnrollmentsControllerGetStudentEnrollments200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubjectsEnrollmentsControllerGetStudentEnrollments200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(StudentCourseEnrollmentRowPage),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SubjectsEnrollmentsControllerGetStudentEnrollments200Response object, {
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
    required SubjectsEnrollmentsControllerGetStudentEnrollments200ResponseBuilder
    result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(StudentCourseEnrollmentRowPage),
          ) as StudentCourseEnrollmentRowPage;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BrightPathResponseMeta),
          ) as BrightPathResponseMeta;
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
  SubjectsEnrollmentsControllerGetStudentEnrollments200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        SubjectsEnrollmentsControllerGetStudentEnrollments200ResponseBuilder();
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
