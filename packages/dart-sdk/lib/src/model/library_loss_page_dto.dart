//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_loss_record_dto.dart';
import 'package:brightpath_api/src/model/library_cursor_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_loss_page_dto.g.dart';

/// LibraryLossPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryLossPageDto
    implements Built<LibraryLossPageDto, LibraryLossPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<LibraryLossRecordDto> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryCursorPageMetaDto get meta;

  LibraryLossPageDto._();

  factory LibraryLossPageDto([void updates(LibraryLossPageDtoBuilder b)]) =
      _$LibraryLossPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryLossPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryLossPageDto> get serializer =>
      _$LibraryLossPageDtoSerializer();
}

class _$LibraryLossPageDtoSerializer
    implements PrimitiveSerializer<LibraryLossPageDto> {
  @override
  final Iterable<Type> types = const [LibraryLossPageDto, _$LibraryLossPageDto];

  @override
  final String wireName = r'LibraryLossPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryLossPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LibraryLossRecordDto),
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
    LibraryLossPageDto object, {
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
    required LibraryLossPageDtoBuilder result,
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
                      FullType(LibraryLossRecordDto),
                    ]),
                  )
                  as BuiltList<LibraryLossRecordDto>;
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
  LibraryLossPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryLossPageDtoBuilder();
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
