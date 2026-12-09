//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_cursor_page_meta_dto.dart';
import 'package:brightpath_api/src/model/library_fine_appeal_read_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_fine_appeal_page_dto.g.dart';

/// LibraryFineAppealPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryFineAppealPageDto
    implements
        Built<LibraryFineAppealPageDto, LibraryFineAppealPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<LibraryFineAppealReadDto> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryCursorPageMetaDto get meta;

  LibraryFineAppealPageDto._();

  factory LibraryFineAppealPageDto([
    void updates(LibraryFineAppealPageDtoBuilder b),
  ]) = _$LibraryFineAppealPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryFineAppealPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryFineAppealPageDto> get serializer =>
      _$LibraryFineAppealPageDtoSerializer();
}

class _$LibraryFineAppealPageDtoSerializer
    implements PrimitiveSerializer<LibraryFineAppealPageDto> {
  @override
  final Iterable<Type> types = const [
    LibraryFineAppealPageDto,
    _$LibraryFineAppealPageDto,
  ];

  @override
  final String wireName = r'LibraryFineAppealPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryFineAppealPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LibraryFineAppealReadDto),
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
    LibraryFineAppealPageDto object, {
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
    required LibraryFineAppealPageDtoBuilder result,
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
                      FullType(LibraryFineAppealReadDto),
                    ]),
                  )
                  as BuiltList<LibraryFineAppealReadDto>;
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
  LibraryFineAppealPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryFineAppealPageDtoBuilder();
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
