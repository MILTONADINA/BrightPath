//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_thesis_list_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_thesis_page_dto.g.dart';

/// UniversityThesisPageDto
///
/// Properties:
/// * [items]
/// * [pagination]
/// * [nextCursor] - Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
@BuiltValue()
abstract class UniversityThesisPageDto
    implements Built<UniversityThesisPageDto, UniversityThesisPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<UniversityThesisListItemDto> get items;

  @BuiltValueField(wireName: r'pagination')
  UniversityThesisPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  /// Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  UniversityThesisPageDto._();

  factory UniversityThesisPageDto(
          [void updates(UniversityThesisPageDtoBuilder b)]) =
      _$UniversityThesisPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityThesisPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityThesisPageDto> get serializer =>
      _$UniversityThesisPageDtoSerializer();
}

class _$UniversityThesisPageDtoSerializer
    implements PrimitiveSerializer<UniversityThesisPageDto> {
  @override
  final Iterable<Type> types = const [
    UniversityThesisPageDto,
    _$UniversityThesisPageDto
  ];

  @override
  final String wireName = r'UniversityThesisPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityThesisPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(UniversityThesisListItemDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(UniversityThesisPageDtoPaginationEnum),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityThesisPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UniversityThesisPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(UniversityThesisListItemDto)]),
          ) as BuiltList<UniversityThesisListItemDto>;
          result.items.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(UniversityThesisPageDtoPaginationEnum),
          ) as UniversityThesisPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityThesisPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityThesisPageDtoBuilder();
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

class UniversityThesisPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const UniversityThesisPageDtoPaginationEnum LIVE_KEYSET =
      _$universityThesisPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<UniversityThesisPageDtoPaginationEnum> get serializer =>
      _$universityThesisPageDtoPaginationEnumSerializer;

  const UniversityThesisPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<UniversityThesisPageDtoPaginationEnum> get values =>
      _$universityThesisPageDtoPaginationEnumValues;
  static UniversityThesisPageDtoPaginationEnum valueOf(String name) =>
      _$universityThesisPageDtoPaginationEnumValueOf(name);
}
