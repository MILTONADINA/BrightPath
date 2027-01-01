//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/course_catalogue_draft_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_course_catalogue_controller_create_draft201_response.g.dart';

/// UniversityCourseCatalogueControllerCreateDraft201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityCourseCatalogueControllerCreateDraft201Response
    implements
        Built<UniversityCourseCatalogueControllerCreateDraft201Response,
            UniversityCourseCatalogueControllerCreateDraft201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  CourseCatalogueDraftView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityCourseCatalogueControllerCreateDraft201Response._();

  factory UniversityCourseCatalogueControllerCreateDraft201Response(
          [void updates(
              UniversityCourseCatalogueControllerCreateDraft201ResponseBuilder
                  b)]) =
      _$UniversityCourseCatalogueControllerCreateDraft201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          UniversityCourseCatalogueControllerCreateDraft201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityCourseCatalogueControllerCreateDraft201Response>
      get serializer =>
          _$UniversityCourseCatalogueControllerCreateDraft201ResponseSerializer();
}

class _$UniversityCourseCatalogueControllerCreateDraft201ResponseSerializer
    implements
        PrimitiveSerializer<
            UniversityCourseCatalogueControllerCreateDraft201Response> {
  @override
  final Iterable<Type> types = const [
    UniversityCourseCatalogueControllerCreateDraft201Response,
    _$UniversityCourseCatalogueControllerCreateDraft201Response
  ];

  @override
  final String wireName =
      r'UniversityCourseCatalogueControllerCreateDraft201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityCourseCatalogueControllerCreateDraft201Response object, {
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
      specifiedType: const FullType(CourseCatalogueDraftView),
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
    UniversityCourseCatalogueControllerCreateDraft201Response object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UniversityCourseCatalogueControllerCreateDraft201ResponseBuilder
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
            specifiedType: const FullType(CourseCatalogueDraftView),
          ) as CourseCatalogueDraftView;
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
  UniversityCourseCatalogueControllerCreateDraft201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityCourseCatalogueControllerCreateDraft201ResponseBuilder();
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
