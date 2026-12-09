//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_return_copy_dto.dart';
import 'package:brightpath_api/src/model/library_cursor_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_copy_page_view.g.dart';

/// LibraryCopyPageView
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryCopyPageView
    implements Built<LibraryCopyPageView, LibraryCopyPageViewBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<LibraryReturnCopyDto> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryCursorPageMetaDto get meta;

  LibraryCopyPageView._();

  factory LibraryCopyPageView([void updates(LibraryCopyPageViewBuilder b)]) =
      _$LibraryCopyPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryCopyPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryCopyPageView> get serializer =>
      _$LibraryCopyPageViewSerializer();
}

class _$LibraryCopyPageViewSerializer
    implements PrimitiveSerializer<LibraryCopyPageView> {
  @override
  final Iterable<Type> types = const [
    LibraryCopyPageView,
    _$LibraryCopyPageView,
  ];

  @override
  final String wireName = r'LibraryCopyPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryCopyPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LibraryReturnCopyDto),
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
    LibraryCopyPageView object, {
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
    required LibraryCopyPageViewBuilder result,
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
                      FullType(LibraryReturnCopyDto),
                    ]),
                  )
                  as BuiltList<LibraryReturnCopyDto>;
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
  LibraryCopyPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryCopyPageViewBuilder();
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
