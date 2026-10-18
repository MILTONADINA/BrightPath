//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/library_controller_find_all_books200_response_data_meta.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/shared_resource_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_resources_controller_list200_response_data.g.dart';

/// LibraryResourcesControllerList200ResponseData
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryResourcesControllerList200ResponseData
    implements
        Built<
          LibraryResourcesControllerList200ResponseData,
          LibraryResourcesControllerList200ResponseDataBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<SharedResourceResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryControllerFindAllBooks200ResponseDataMeta get meta;

  LibraryResourcesControllerList200ResponseData._();

  factory LibraryResourcesControllerList200ResponseData([
    void updates(LibraryResourcesControllerList200ResponseDataBuilder b),
  ]) = _$LibraryResourcesControllerList200ResponseData;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    LibraryResourcesControllerList200ResponseDataBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryResourcesControllerList200ResponseData>
  get serializer => _$LibraryResourcesControllerList200ResponseDataSerializer();
}

class _$LibraryResourcesControllerList200ResponseDataSerializer
    implements
        PrimitiveSerializer<LibraryResourcesControllerList200ResponseData> {
  @override
  final Iterable<Type> types = const [
    LibraryResourcesControllerList200ResponseData,
    _$LibraryResourcesControllerList200ResponseData,
  ];

  @override
  final String wireName = r'LibraryResourcesControllerList200ResponseData';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryResourcesControllerList200ResponseData object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
        LibraryControllerFindAllBooks200ResponseDataMeta,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryResourcesControllerList200ResponseData object, {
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
    required LibraryResourcesControllerList200ResponseDataBuilder result,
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
              FullType(SharedResourceResponseDto),
            ]),
          ) as BuiltList<SharedResourceResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              LibraryControllerFindAllBooks200ResponseDataMeta,
            ),
          ) as LibraryControllerFindAllBooks200ResponseDataMeta;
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
  LibraryResourcesControllerList200ResponseData deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryResourcesControllerList200ResponseDataBuilder();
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
