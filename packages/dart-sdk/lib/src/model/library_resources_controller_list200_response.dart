//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_controller_find_all_books200_response_meta.dart';
import 'package:brightpath_api/src/model/shared_resource_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_resources_controller_list200_response.g.dart';

/// LibraryResourcesControllerList200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryResourcesControllerList200Response
    implements
        Built<
          LibraryResourcesControllerList200Response,
          LibraryResourcesControllerList200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<SharedResourceResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryControllerFindAllBooks200ResponseMeta get meta;

  LibraryResourcesControllerList200Response._();

  factory LibraryResourcesControllerList200Response([
    void updates(LibraryResourcesControllerList200ResponseBuilder b),
  ]) = _$LibraryResourcesControllerList200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryResourcesControllerList200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryResourcesControllerList200Response> get serializer =>
      _$LibraryResourcesControllerList200ResponseSerializer();
}

class _$LibraryResourcesControllerList200ResponseSerializer
    implements PrimitiveSerializer<LibraryResourcesControllerList200Response> {
  @override
  final Iterable<Type> types = const [
    LibraryResourcesControllerList200Response,
    _$LibraryResourcesControllerList200Response,
  ];

  @override
  final String wireName = r'LibraryResourcesControllerList200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryResourcesControllerList200Response object, {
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
        FullType(SharedResourceResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(
        LibraryControllerFindAllBooks200ResponseMeta,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryResourcesControllerList200Response object, {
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
    required LibraryResourcesControllerList200ResponseBuilder result,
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
              FullType(SharedResourceResponseDto),
            ]),
          ) as BuiltList<SharedResourceResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              LibraryControllerFindAllBooks200ResponseMeta,
            ),
          ) as LibraryControllerFindAllBooks200ResponseMeta;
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
  LibraryResourcesControllerList200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryResourcesControllerList200ResponseBuilder();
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
