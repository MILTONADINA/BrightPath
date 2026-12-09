//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_cursor_page_meta_dto.dart';
import 'package:brightpath_api/src/model/library_fine_obligation_read_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_fine_obligation_page_dto.g.dart';

/// LibraryFineObligationPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryFineObligationPageDto
    implements
        Built<
          LibraryFineObligationPageDto,
          LibraryFineObligationPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LibraryFineObligationReadDto> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryCursorPageMetaDto get meta;

  LibraryFineObligationPageDto._();

  factory LibraryFineObligationPageDto([
    void updates(LibraryFineObligationPageDtoBuilder b),
  ]) = _$LibraryFineObligationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryFineObligationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryFineObligationPageDto> get serializer =>
      _$LibraryFineObligationPageDtoSerializer();
}

class _$LibraryFineObligationPageDtoSerializer
    implements PrimitiveSerializer<LibraryFineObligationPageDto> {
  @override
  final Iterable<Type> types = const [
    LibraryFineObligationPageDto,
    _$LibraryFineObligationPageDto,
  ];

  @override
  final String wireName = r'LibraryFineObligationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryFineObligationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LibraryFineObligationReadDto),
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
    LibraryFineObligationPageDto object, {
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
    required LibraryFineObligationPageDtoBuilder result,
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
                      FullType(LibraryFineObligationReadDto),
                    ]),
                  )
                  as BuiltList<LibraryFineObligationReadDto>;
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
  LibraryFineObligationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryFineObligationPageDtoBuilder();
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
