//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/structure_options_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_structure_pages_controller_faculties200_response.g.dart';

/// UniversityStructurePagesControllerFaculties200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityStructurePagesControllerFaculties200Response
    implements
        Built<UniversityStructurePagesControllerFaculties200Response,
            UniversityStructurePagesControllerFaculties200ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  StructureOptionsPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityStructurePagesControllerFaculties200Response._();

  factory UniversityStructurePagesControllerFaculties200Response(
      [void updates(
          UniversityStructurePagesControllerFaculties200ResponseBuilder
              b)]) = _$UniversityStructurePagesControllerFaculties200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          UniversityStructurePagesControllerFaculties200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityStructurePagesControllerFaculties200Response>
      get serializer =>
          _$UniversityStructurePagesControllerFaculties200ResponseSerializer();
}

class _$UniversityStructurePagesControllerFaculties200ResponseSerializer
    implements
        PrimitiveSerializer<
            UniversityStructurePagesControllerFaculties200Response> {
  @override
  final Iterable<Type> types = const [
    UniversityStructurePagesControllerFaculties200Response,
    _$UniversityStructurePagesControllerFaculties200Response
  ];

  @override
  final String wireName =
      r'UniversityStructurePagesControllerFaculties200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityStructurePagesControllerFaculties200Response object, {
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
      specifiedType: const FullType(StructureOptionsPageDto),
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
    UniversityStructurePagesControllerFaculties200Response object, {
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
    required UniversityStructurePagesControllerFaculties200ResponseBuilder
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
            specifiedType: const FullType(StructureOptionsPageDto),
          ) as StructureOptionsPageDto;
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
  UniversityStructurePagesControllerFaculties200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityStructurePagesControllerFaculties200ResponseBuilder();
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
