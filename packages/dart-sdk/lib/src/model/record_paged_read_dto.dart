//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/paged_read_page_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_paged_read_dto.g.dart';

/// RecordPagedReadDto
///
/// Properties:
/// * [pages] - Pages in read order; each page holds at most 100 rows
@BuiltValue()
abstract class RecordPagedReadDto
    implements Built<RecordPagedReadDto, RecordPagedReadDtoBuilder> {
  /// Pages in read order; each page holds at most 100 rows
  @BuiltValueField(wireName: r'pages')
  BuiltList<PagedReadPageDto> get pages;

  RecordPagedReadDto._();

  factory RecordPagedReadDto([void updates(RecordPagedReadDtoBuilder b)]) =
      _$RecordPagedReadDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordPagedReadDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordPagedReadDto> get serializer =>
      _$RecordPagedReadDtoSerializer();
}

class _$RecordPagedReadDtoSerializer
    implements PrimitiveSerializer<RecordPagedReadDto> {
  @override
  final Iterable<Type> types = const [RecordPagedReadDto, _$RecordPagedReadDto];

  @override
  final String wireName = r'RecordPagedReadDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordPagedReadDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pages';
    yield serializers.serialize(
      object.pages,
      specifiedType: const FullType(BuiltList, [FullType(PagedReadPageDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordPagedReadDto object, {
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
    required RecordPagedReadDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pages':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(PagedReadPageDto),
            ]),
          ) as BuiltList<PagedReadPageDto>;
          result.pages.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordPagedReadDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordPagedReadDtoBuilder();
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
