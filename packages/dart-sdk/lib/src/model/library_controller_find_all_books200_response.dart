//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_controller_find_all_books200_response_meta.dart';
import 'package:brightpath_api/src/model/library_book_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_controller_find_all_books200_response.g.dart';

/// LibraryControllerFindAllBooks200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryControllerFindAllBooks200Response
    implements
        Built<
          LibraryControllerFindAllBooks200Response,
          LibraryControllerFindAllBooks200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<LibraryBookResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryControllerFindAllBooks200ResponseMeta get meta;

  LibraryControllerFindAllBooks200Response._();

  factory LibraryControllerFindAllBooks200Response([
    void updates(LibraryControllerFindAllBooks200ResponseBuilder b),
  ]) = _$LibraryControllerFindAllBooks200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryControllerFindAllBooks200ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryControllerFindAllBooks200Response> get serializer =>
      _$LibraryControllerFindAllBooks200ResponseSerializer();
}

class _$LibraryControllerFindAllBooks200ResponseSerializer
    implements PrimitiveSerializer<LibraryControllerFindAllBooks200Response> {
  @override
  final Iterable<Type> types = const [
    LibraryControllerFindAllBooks200Response,
    _$LibraryControllerFindAllBooks200Response,
  ];

  @override
  final String wireName = r'LibraryControllerFindAllBooks200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryControllerFindAllBooks200Response object, {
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
        FullType(LibraryBookResponseDto),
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
    LibraryControllerFindAllBooks200Response object, {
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
    required LibraryControllerFindAllBooks200ResponseBuilder result,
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
              FullType(LibraryBookResponseDto),
            ]),
          ) as BuiltList<LibraryBookResponseDto>;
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
  LibraryControllerFindAllBooks200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryControllerFindAllBooks200ResponseBuilder();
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
