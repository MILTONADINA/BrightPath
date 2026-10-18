//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_cursor_meta_dto.dart';
import 'package:brightpath_api/src/model/library_title_list_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_title_page_response_dto.g.dart';

/// LibraryTitlePageResponseDto
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryTitlePageResponseDto
    implements
        Built<LibraryTitlePageResponseDto, LibraryTitlePageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<LibraryTitleListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryCursorMetaDto get meta;

  LibraryTitlePageResponseDto._();

  factory LibraryTitlePageResponseDto([
    void updates(LibraryTitlePageResponseDtoBuilder b),
  ]) = _$LibraryTitlePageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryTitlePageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryTitlePageResponseDto> get serializer =>
      _$LibraryTitlePageResponseDtoSerializer();
}

class _$LibraryTitlePageResponseDtoSerializer
    implements PrimitiveSerializer<LibraryTitlePageResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryTitlePageResponseDto,
    _$LibraryTitlePageResponseDto,
  ];

  @override
  final String wireName = r'LibraryTitlePageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryTitlePageResponseDto object, {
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
        FullType(LibraryTitleListItemDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LibraryCursorMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryTitlePageResponseDto object, {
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
    required LibraryTitlePageResponseDtoBuilder result,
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
              FullType(LibraryTitleListItemDto),
            ]),
          ) as BuiltList<LibraryTitleListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LibraryCursorMetaDto),
          ) as LibraryCursorMetaDto;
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
  LibraryTitlePageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryTitlePageResponseDtoBuilder();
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
