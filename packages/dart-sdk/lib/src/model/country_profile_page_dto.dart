//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/country_profile_summary_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'country_profile_page_dto.g.dart';

/// CountryProfilePageDto
///
/// Properties:
/// * [items]
/// * [pagination]
/// * [nextCursor]
@BuiltValue()
abstract class CountryProfilePageDto
    implements Built<CountryProfilePageDto, CountryProfilePageDtoBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<CountryProfileSummaryDto> get items;

  @BuiltValueField(wireName: r'pagination')
  CountryProfilePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  CountryProfilePageDto._();

  factory CountryProfilePageDto(
      [void updates(CountryProfilePageDtoBuilder b)]) = _$CountryProfilePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CountryProfilePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CountryProfilePageDto> get serializer =>
      _$CountryProfilePageDtoSerializer();
}

class _$CountryProfilePageDtoSerializer
    implements PrimitiveSerializer<CountryProfilePageDto> {
  @override
  final Iterable<Type> types = const [
    CountryProfilePageDto,
    _$CountryProfilePageDto
  ];

  @override
  final String wireName = r'CountryProfilePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CountryProfilePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(CountryProfileSummaryDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(CountryProfilePageDtoPaginationEnum),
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
    CountryProfilePageDto object, {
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
    required CountryProfilePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(CountryProfileSummaryDto)]),
          ) as BuiltList<CountryProfileSummaryDto>;
          result.items.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CountryProfilePageDtoPaginationEnum),
          ) as CountryProfilePageDtoPaginationEnum;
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
  CountryProfilePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CountryProfilePageDtoBuilder();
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

class CountryProfilePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const CountryProfilePageDtoPaginationEnum LIVE_KEYSET =
      _$countryProfilePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<CountryProfilePageDtoPaginationEnum> get serializer =>
      _$countryProfilePageDtoPaginationEnumSerializer;

  const CountryProfilePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<CountryProfilePageDtoPaginationEnum> get values =>
      _$countryProfilePageDtoPaginationEnumValues;
  static CountryProfilePageDtoPaginationEnum valueOf(String name) =>
      _$countryProfilePageDtoPaginationEnumValueOf(name);
}
