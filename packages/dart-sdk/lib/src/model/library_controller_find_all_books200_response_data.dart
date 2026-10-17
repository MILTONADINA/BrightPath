//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/library_controller_find_all_books200_response_data_meta.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_book_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_controller_find_all_books200_response_data.g.dart';

/// LibraryControllerFindAllBooks200ResponseData
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryControllerFindAllBooks200ResponseData
    implements
        Built<
          LibraryControllerFindAllBooks200ResponseData,
          LibraryControllerFindAllBooks200ResponseDataBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LibraryBookResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryControllerFindAllBooks200ResponseDataMeta get meta;

  LibraryControllerFindAllBooks200ResponseData._();

  factory LibraryControllerFindAllBooks200ResponseData([
    void updates(LibraryControllerFindAllBooks200ResponseDataBuilder b),
  ]) = _$LibraryControllerFindAllBooks200ResponseData;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    LibraryControllerFindAllBooks200ResponseDataBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryControllerFindAllBooks200ResponseData>
  get serializer => _$LibraryControllerFindAllBooks200ResponseDataSerializer();
}

class _$LibraryControllerFindAllBooks200ResponseDataSerializer
    implements
        PrimitiveSerializer<LibraryControllerFindAllBooks200ResponseData> {
  @override
  final Iterable<Type> types = const [
    LibraryControllerFindAllBooks200ResponseData,
    _$LibraryControllerFindAllBooks200ResponseData,
  ];

  @override
  final String wireName = r'LibraryControllerFindAllBooks200ResponseData';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryControllerFindAllBooks200ResponseData object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LibraryBookResponseDto),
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
    LibraryControllerFindAllBooks200ResponseData object, {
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
    required LibraryControllerFindAllBooks200ResponseDataBuilder result,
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
              FullType(LibraryBookResponseDto),
            ]),
          ) as BuiltList<LibraryBookResponseDto>;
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
  LibraryControllerFindAllBooks200ResponseData deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryControllerFindAllBooks200ResponseDataBuilder();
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
