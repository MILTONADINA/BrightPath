//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_controller_find_all_books200_response_data_meta.g.dart';

/// LibraryControllerFindAllBooks200ResponseDataMeta
///
/// Properties:
/// * [page]
/// * [limit]
/// * [hasMore]
@BuiltValue()
abstract class LibraryControllerFindAllBooks200ResponseDataMeta
    implements
        Built<
          LibraryControllerFindAllBooks200ResponseDataMeta,
          LibraryControllerFindAllBooks200ResponseDataMetaBuilder
        > {
  @BuiltValueField(wireName: r'page')
  int get page;

  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  LibraryControllerFindAllBooks200ResponseDataMeta._();

  factory LibraryControllerFindAllBooks200ResponseDataMeta([
    void updates(LibraryControllerFindAllBooks200ResponseDataMetaBuilder b),
  ]) = _$LibraryControllerFindAllBooks200ResponseDataMeta;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    LibraryControllerFindAllBooks200ResponseDataMetaBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryControllerFindAllBooks200ResponseDataMeta>
  get serializer =>
      _$LibraryControllerFindAllBooks200ResponseDataMetaSerializer();
}

class _$LibraryControllerFindAllBooks200ResponseDataMetaSerializer
    implements
        PrimitiveSerializer<LibraryControllerFindAllBooks200ResponseDataMeta> {
  @override
  final Iterable<Type> types = const [
    LibraryControllerFindAllBooks200ResponseDataMeta,
    _$LibraryControllerFindAllBooks200ResponseDataMeta,
  ];

  @override
  final String wireName = r'LibraryControllerFindAllBooks200ResponseDataMeta';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryControllerFindAllBooks200ResponseDataMeta object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'page';
    yield serializers.serialize(
      object.page,
      specifiedType: const FullType(int),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(int),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryControllerFindAllBooks200ResponseDataMeta object, {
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
    required LibraryControllerFindAllBooks200ResponseDataMetaBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'page':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.page = valueDes;
          break;
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryControllerFindAllBooks200ResponseDataMeta deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryControllerFindAllBooks200ResponseDataMetaBuilder();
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
