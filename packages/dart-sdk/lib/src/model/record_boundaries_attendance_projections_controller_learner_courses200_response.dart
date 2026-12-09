//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/record_boundaries_attendance_course_projection_page_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_attendance_projections_controller_learner_courses200_response.g.dart';

/// RecordBoundariesAttendanceProjectionsControllerLearnerCourses200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class RecordBoundariesAttendanceProjectionsControllerLearnerCourses200Response
    implements
        Built<
          RecordBoundariesAttendanceProjectionsControllerLearnerCourses200Response,
          RecordBoundariesAttendanceProjectionsControllerLearnerCourses200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  RecordBoundariesAttendanceCourseProjectionPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  RecordBoundariesAttendanceProjectionsControllerLearnerCourses200Response._();

  factory RecordBoundariesAttendanceProjectionsControllerLearnerCourses200Response([
    void updates(
      RecordBoundariesAttendanceProjectionsControllerLearnerCourses200ResponseBuilder
      b,
    ),
  ]) =
      _$RecordBoundariesAttendanceProjectionsControllerLearnerCourses200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RecordBoundariesAttendanceProjectionsControllerLearnerCourses200ResponseBuilder
    b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    RecordBoundariesAttendanceProjectionsControllerLearnerCourses200Response
  >
  get serializer =>
      _$RecordBoundariesAttendanceProjectionsControllerLearnerCourses200ResponseSerializer();
}

class _$RecordBoundariesAttendanceProjectionsControllerLearnerCourses200ResponseSerializer
    implements
        PrimitiveSerializer<
          RecordBoundariesAttendanceProjectionsControllerLearnerCourses200Response
        > {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesAttendanceProjectionsControllerLearnerCourses200Response,
    _$RecordBoundariesAttendanceProjectionsControllerLearnerCourses200Response,
  ];

  @override
  final String wireName =
      r'RecordBoundariesAttendanceProjectionsControllerLearnerCourses200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesAttendanceProjectionsControllerLearnerCourses200Response
    object, {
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
      specifiedType: const FullType(
        RecordBoundariesAttendanceCourseProjectionPageDto,
      ),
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
    RecordBoundariesAttendanceProjectionsControllerLearnerCourses200Response
    object, {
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
    required RecordBoundariesAttendanceProjectionsControllerLearnerCourses200ResponseBuilder
    result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceCourseProjectionPageDto,
                    ),
                  )
                  as RecordBoundariesAttendanceCourseProjectionPageDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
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
  RecordBoundariesAttendanceProjectionsControllerLearnerCourses200Response
  deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        RecordBoundariesAttendanceProjectionsControllerLearnerCourses200ResponseBuilder();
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
