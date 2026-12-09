//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_cursor_page_meta_dto.dart';
import 'package:brightpath_api/src/model/library_title_detail_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_title_page_view.g.dart';

/// LibraryTitlePageView
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryTitlePageView
    implements Built<LibraryTitlePageView, LibraryTitlePageViewBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<LibraryTitleDetailDto> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryCursorPageMetaDto get meta;

  LibraryTitlePageView._();

  factory LibraryTitlePageView([void updates(LibraryTitlePageViewBuilder b)]) =
      _$LibraryTitlePageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryTitlePageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryTitlePageView> get serializer =>
      _$LibraryTitlePageViewSerializer();
}

class _$LibraryTitlePageViewSerializer
    implements PrimitiveSerializer<LibraryTitlePageView> {
  @override
  final Iterable<Type> types = const [
    LibraryTitlePageView,
    _$LibraryTitlePageView,
  ];

  @override
  final String wireName = r'LibraryTitlePageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryTitlePageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LibraryTitleDetailDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LibraryCursorPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryTitlePageView object, {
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
    required LibraryTitlePageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LibraryTitleDetailDto),
                    ]),
                  )
                  as BuiltList<LibraryTitleDetailDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LibraryCursorPageMetaDto),
                  )
                  as LibraryCursorPageMetaDto;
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
  LibraryTitlePageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryTitlePageViewBuilder();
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
