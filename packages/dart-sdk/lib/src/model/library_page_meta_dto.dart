//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_page_meta_dto.g.dart';

/// LibraryPageMetaDto
///
/// Properties:
/// * [page]
/// * [limit]
/// * [hasMore]
@BuiltValue()
abstract class LibraryPageMetaDto
    implements Built<LibraryPageMetaDto, LibraryPageMetaDtoBuilder> {
  @BuiltValueField(wireName: r'page')
  int get page;

  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  LibraryPageMetaDto._();

  factory LibraryPageMetaDto([void updates(LibraryPageMetaDtoBuilder b)]) =
      _$LibraryPageMetaDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryPageMetaDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryPageMetaDto> get serializer =>
      _$LibraryPageMetaDtoSerializer();
}

class _$LibraryPageMetaDtoSerializer
    implements PrimitiveSerializer<LibraryPageMetaDto> {
  @override
  final Iterable<Type> types = const [LibraryPageMetaDto, _$LibraryPageMetaDto];

  @override
  final String wireName = r'LibraryPageMetaDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryPageMetaDto object, {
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
    LibraryPageMetaDto object, {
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
    required LibraryPageMetaDtoBuilder result,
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
  LibraryPageMetaDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryPageMetaDtoBuilder();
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
