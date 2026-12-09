//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/library_licence_list_item_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_cursor_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_licence_page_view.g.dart';

/// LibraryLicencePageView
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryLicencePageView
    implements Built<LibraryLicencePageView, LibraryLicencePageViewBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<LibraryLicenceListItemView> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryCursorPageMetaDto get meta;

  LibraryLicencePageView._();

  factory LibraryLicencePageView([
    void updates(LibraryLicencePageViewBuilder b),
  ]) = _$LibraryLicencePageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryLicencePageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryLicencePageView> get serializer =>
      _$LibraryLicencePageViewSerializer();
}

class _$LibraryLicencePageViewSerializer
    implements PrimitiveSerializer<LibraryLicencePageView> {
  @override
  final Iterable<Type> types = const [
    LibraryLicencePageView,
    _$LibraryLicencePageView,
  ];

  @override
  final String wireName = r'LibraryLicencePageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryLicencePageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LibraryLicenceListItemView),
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
    LibraryLicencePageView object, {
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
    required LibraryLicencePageViewBuilder result,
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
                      FullType(LibraryLicenceListItemView),
                    ]),
                  )
                  as BuiltList<LibraryLicenceListItemView>;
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
  LibraryLicencePageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryLicencePageViewBuilder();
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
