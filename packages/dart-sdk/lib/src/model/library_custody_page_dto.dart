//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/library_cursor_page_meta_dto.dart';
import 'package:brightpath_api/src/model/library_custody_transition_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_custody_page_dto.g.dart';

/// LibraryCustodyPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LibraryCustodyPageDto
    implements Built<LibraryCustodyPageDto, LibraryCustodyPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<LibraryCustodyTransitionDto> get data;

  @BuiltValueField(wireName: r'meta')
  LibraryCursorPageMetaDto get meta;

  LibraryCustodyPageDto._();

  factory LibraryCustodyPageDto([
    void updates(LibraryCustodyPageDtoBuilder b),
  ]) = _$LibraryCustodyPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryCustodyPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryCustodyPageDto> get serializer =>
      _$LibraryCustodyPageDtoSerializer();
}

class _$LibraryCustodyPageDtoSerializer
    implements PrimitiveSerializer<LibraryCustodyPageDto> {
  @override
  final Iterable<Type> types = const [
    LibraryCustodyPageDto,
    _$LibraryCustodyPageDto,
  ];

  @override
  final String wireName = r'LibraryCustodyPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryCustodyPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LibraryCustodyTransitionDto),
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
    LibraryCustodyPageDto object, {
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
    required LibraryCustodyPageDtoBuilder result,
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
                      FullType(LibraryCustodyTransitionDto),
                    ]),
                  )
                  as BuiltList<LibraryCustodyTransitionDto>;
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
  LibraryCustodyPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryCustodyPageDtoBuilder();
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
