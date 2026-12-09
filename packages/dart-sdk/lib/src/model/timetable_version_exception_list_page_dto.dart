//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/timetable_version_exception_list_item_dto.dart';
import 'package:brightpath_api/src/model/timetable_version_list_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_exception_list_page_dto.g.dart';

/// TimetableVersionExceptionListPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class TimetableVersionExceptionListPageDto
    implements
        Built<
          TimetableVersionExceptionListPageDto,
          TimetableVersionExceptionListPageDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TimetableVersionExceptionListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  TimetableVersionListPageMetaDto get meta;

  TimetableVersionExceptionListPageDto._();

  factory TimetableVersionExceptionListPageDto([
    void updates(TimetableVersionExceptionListPageDtoBuilder b),
  ]) = _$TimetableVersionExceptionListPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionExceptionListPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionExceptionListPageDto> get serializer =>
      _$TimetableVersionExceptionListPageDtoSerializer();
}

class _$TimetableVersionExceptionListPageDtoSerializer
    implements PrimitiveSerializer<TimetableVersionExceptionListPageDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionExceptionListPageDto,
    _$TimetableVersionExceptionListPageDto,
  ];

  @override
  final String wireName = r'TimetableVersionExceptionListPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionExceptionListPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TimetableVersionExceptionListItemDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(TimetableVersionListPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionExceptionListPageDto object, {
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
    required TimetableVersionExceptionListPageDtoBuilder result,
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
                      FullType(TimetableVersionExceptionListItemDto),
                    ]),
                  )
                  as BuiltList<TimetableVersionExceptionListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TimetableVersionListPageMetaDto,
                    ),
                  )
                  as TimetableVersionListPageMetaDto;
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
  TimetableVersionExceptionListPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionExceptionListPageDtoBuilder();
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
