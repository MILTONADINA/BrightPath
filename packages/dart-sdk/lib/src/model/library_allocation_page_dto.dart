//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/library_allocation_read_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_cursor_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_allocation_page_dto.g.dart';

/// LibraryAllocationPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryAllocationPageDto
    implements
        Built<LibraryAllocationPageDto, LibraryAllocationPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<LibraryAllocationReadDto> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryCursorPageMetaDto get meta;

  LibraryAllocationPageDto._();

  factory LibraryAllocationPageDto([
    void updates(LibraryAllocationPageDtoBuilder b),
  ]) = _$LibraryAllocationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryAllocationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryAllocationPageDto> get serializer =>
      _$LibraryAllocationPageDtoSerializer();
}

class _$LibraryAllocationPageDtoSerializer
    implements PrimitiveSerializer<LibraryAllocationPageDto> {
  @override
  final Iterable<Type> types = const [
    LibraryAllocationPageDto,
    _$LibraryAllocationPageDto,
  ];

  @override
  final String wireName = r'LibraryAllocationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryAllocationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LibraryAllocationReadDto),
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
    LibraryAllocationPageDto object, {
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
    required LibraryAllocationPageDtoBuilder result,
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
                      FullType(LibraryAllocationReadDto),
                    ]),
                  )
                  as BuiltList<LibraryAllocationReadDto>;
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
  LibraryAllocationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryAllocationPageDtoBuilder();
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
