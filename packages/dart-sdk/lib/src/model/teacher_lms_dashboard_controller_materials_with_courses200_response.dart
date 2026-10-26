//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/teacher_material_with_course_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'teacher_lms_dashboard_controller_materials_with_courses200_response.g.dart';

/// TeacherLmsDashboardControllerMaterialsWithCourses200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TeacherLmsDashboardControllerMaterialsWithCourses200Response
    implements
        Built<
          TeacherLmsDashboardControllerMaterialsWithCourses200Response,
          TeacherLmsDashboardControllerMaterialsWithCourses200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<TeacherMaterialWithCourseResponseDto> get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TeacherLmsDashboardControllerMaterialsWithCourses200Response._();

  factory TeacherLmsDashboardControllerMaterialsWithCourses200Response([
    void updates(
      TeacherLmsDashboardControllerMaterialsWithCourses200ResponseBuilder b,
    ),
  ]) = _$TeacherLmsDashboardControllerMaterialsWithCourses200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TeacherLmsDashboardControllerMaterialsWithCourses200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    TeacherLmsDashboardControllerMaterialsWithCourses200Response
  >
  get serializer =>
      _$TeacherLmsDashboardControllerMaterialsWithCourses200ResponseSerializer();
}

class _$TeacherLmsDashboardControllerMaterialsWithCourses200ResponseSerializer
    implements
        PrimitiveSerializer<
          TeacherLmsDashboardControllerMaterialsWithCourses200Response
        > {
  @override
  final Iterable<Type> types = const [
    TeacherLmsDashboardControllerMaterialsWithCourses200Response,
    _$TeacherLmsDashboardControllerMaterialsWithCourses200Response,
  ];

  @override
  final String wireName =
      r'TeacherLmsDashboardControllerMaterialsWithCourses200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TeacherLmsDashboardControllerMaterialsWithCourses200Response object, {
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
      specifiedType: const FullType(BuiltList, [
        FullType(TeacherMaterialWithCourseResponseDto),
      ]),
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
    TeacherLmsDashboardControllerMaterialsWithCourses200Response object, {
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
    required TeacherLmsDashboardControllerMaterialsWithCourses200ResponseBuilder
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
            specifiedType: const FullType(BuiltList, [
              FullType(TeacherMaterialWithCourseResponseDto),
            ]),
          ) as BuiltList<TeacherMaterialWithCourseResponseDto>;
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
  TeacherLmsDashboardControllerMaterialsWithCourses200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TeacherLmsDashboardControllerMaterialsWithCourses200ResponseBuilder();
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
