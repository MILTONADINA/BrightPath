//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_research_own_project_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_own_project_page_dto.g.dart';

/// UniversityResearchOwnProjectPageDto
///
/// Properties:
/// * [items]
/// * [limit]
/// * [nextCursor] - Pass as cursor for the next page; NULL on the last page
/// * [pagination]
@BuiltValue()
abstract class UniversityResearchOwnProjectPageDto
    implements
        Built<UniversityResearchOwnProjectPageDto,
            UniversityResearchOwnProjectPageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<UniversityResearchOwnProjectViewDto> get items;

  @BuiltValueField(wireName: r'limit')
  num get limit;

  /// Pass as cursor for the next page; NULL on the last page
  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  @BuiltValueField(wireName: r'pagination')
  UniversityResearchOwnProjectPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  UniversityResearchOwnProjectPageDto._();

  factory UniversityResearchOwnProjectPageDto(
          [void updates(UniversityResearchOwnProjectPageDtoBuilder b)]) =
      _$UniversityResearchOwnProjectPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchOwnProjectPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchOwnProjectPageDto> get serializer =>
      _$UniversityResearchOwnProjectPageDtoSerializer();
}

class _$UniversityResearchOwnProjectPageDtoSerializer
    implements PrimitiveSerializer<UniversityResearchOwnProjectPageDto> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchOwnProjectPageDto,
    _$UniversityResearchOwnProjectPageDto
  ];

  @override
  final String wireName = r'UniversityResearchOwnProjectPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchOwnProjectPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(
          BuiltList, [FullType(UniversityResearchOwnProjectViewDto)]),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(UniversityResearchOwnProjectPageDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchOwnProjectPageDto object, {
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
    required UniversityResearchOwnProjectPageDtoBuilder result,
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
                BuiltList, [FullType(UniversityResearchOwnProjectViewDto)]),
          ) as BuiltList<UniversityResearchOwnProjectViewDto>;
          result.items.replace(valueDes);
          break;
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.limit = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                UniversityResearchOwnProjectPageDtoPaginationEnum),
          ) as UniversityResearchOwnProjectPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchOwnProjectPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchOwnProjectPageDtoBuilder();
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

class UniversityResearchOwnProjectPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const UniversityResearchOwnProjectPageDtoPaginationEnum LIVE_KEYSET =
      _$universityResearchOwnProjectPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<UniversityResearchOwnProjectPageDtoPaginationEnum>
      get serializer =>
          _$universityResearchOwnProjectPageDtoPaginationEnumSerializer;

  const UniversityResearchOwnProjectPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<UniversityResearchOwnProjectPageDtoPaginationEnum>
      get values => _$universityResearchOwnProjectPageDtoPaginationEnumValues;
  static UniversityResearchOwnProjectPageDtoPaginationEnum valueOf(
          String name) =>
      _$universityResearchOwnProjectPageDtoPaginationEnumValueOf(name);
}
