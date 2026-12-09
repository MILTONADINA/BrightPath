//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/course_materials_by_courses_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_materials_controller_by_courses200_response.g.dart';

/// CourseMaterialsControllerByCourses200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class CourseMaterialsControllerByCourses200Response
    implements
        Built<
          CourseMaterialsControllerByCourses200Response,
          CourseMaterialsControllerByCourses200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  CourseMaterialsByCoursesPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  CourseMaterialsControllerByCourses200Response._();

  factory CourseMaterialsControllerByCourses200Response([
    void updates(CourseMaterialsControllerByCourses200ResponseBuilder b),
  ]) = _$CourseMaterialsControllerByCourses200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    CourseMaterialsControllerByCourses200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseMaterialsControllerByCourses200Response>
  get serializer => _$CourseMaterialsControllerByCourses200ResponseSerializer();
}

class _$CourseMaterialsControllerByCourses200ResponseSerializer
    implements
        PrimitiveSerializer<CourseMaterialsControllerByCourses200Response> {
  @override
  final Iterable<Type> types = const [
    CourseMaterialsControllerByCourses200Response,
    _$CourseMaterialsControllerByCourses200Response,
  ];

  @override
  final String wireName = r'CourseMaterialsControllerByCourses200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseMaterialsControllerByCourses200Response object, {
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
      specifiedType: const FullType(CourseMaterialsByCoursesPageDto),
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
    CourseMaterialsControllerByCourses200Response object, {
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
    required CourseMaterialsControllerByCourses200ResponseBuilder result,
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
                      CourseMaterialsByCoursesPageDto,
                    ),
                  )
                  as CourseMaterialsByCoursesPageDto;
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
  CourseMaterialsControllerByCourses200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseMaterialsControllerByCourses200ResponseBuilder();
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
