//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_own_research_project_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_own_research_project_page_dto.g.dart';

/// UniversityOwnResearchProjectPageDto
///
/// Properties:
/// * [items]
/// * [pagination]
/// * [nextCursor] - Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
@BuiltValue()
abstract class UniversityOwnResearchProjectPageDto
    implements
        Built<UniversityOwnResearchProjectPageDto,
            UniversityOwnResearchProjectPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<UniversityOwnResearchProjectDto> get items;

  @BuiltValueField(wireName: r'pagination')
  UniversityOwnResearchProjectPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  /// Opaque cursor for the next page, bound to this endpoint, filters, tenant and school scope; null on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  UniversityOwnResearchProjectPageDto._();

  factory UniversityOwnResearchProjectPageDto(
          [void updates(UniversityOwnResearchProjectPageDtoBuilder b)]) =
      _$UniversityOwnResearchProjectPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityOwnResearchProjectPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityOwnResearchProjectPageDto> get serializer =>
      _$UniversityOwnResearchProjectPageDtoSerializer();
}

class _$UniversityOwnResearchProjectPageDtoSerializer
    implements PrimitiveSerializer<UniversityOwnResearchProjectPageDto> {
  @override
  final Iterable<Type> types = const [
    UniversityOwnResearchProjectPageDto,
    _$UniversityOwnResearchProjectPageDto
  ];

  @override
  final String wireName = r'UniversityOwnResearchProjectPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityOwnResearchProjectPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(UniversityOwnResearchProjectDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(UniversityOwnResearchProjectPageDtoPaginationEnum),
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
    UniversityOwnResearchProjectPageDto object, {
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
    required UniversityOwnResearchProjectPageDtoBuilder result,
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
                BuiltList, [FullType(UniversityOwnResearchProjectDto)]),
          ) as BuiltList<UniversityOwnResearchProjectDto>;
          result.items.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                UniversityOwnResearchProjectPageDtoPaginationEnum),
          ) as UniversityOwnResearchProjectPageDtoPaginationEnum;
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
  UniversityOwnResearchProjectPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityOwnResearchProjectPageDtoBuilder();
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

class UniversityOwnResearchProjectPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const UniversityOwnResearchProjectPageDtoPaginationEnum LIVE_KEYSET =
      _$universityOwnResearchProjectPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<UniversityOwnResearchProjectPageDtoPaginationEnum>
      get serializer =>
          _$universityOwnResearchProjectPageDtoPaginationEnumSerializer;

  const UniversityOwnResearchProjectPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<UniversityOwnResearchProjectPageDtoPaginationEnum>
      get values => _$universityOwnResearchProjectPageDtoPaginationEnumValues;
  static UniversityOwnResearchProjectPageDtoPaginationEnum valueOf(
          String name) =>
      _$universityOwnResearchProjectPageDtoPaginationEnumValueOf(name);
}
