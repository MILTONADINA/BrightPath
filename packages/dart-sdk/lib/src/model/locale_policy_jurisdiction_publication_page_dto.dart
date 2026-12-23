//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/locale_policy_jurisdiction_publication_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/locale_policy_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_jurisdiction_publication_page_dto.g.dart';

/// LocalePolicyJurisdictionPublicationPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LocalePolicyJurisdictionPublicationPageDto
    implements
        Built<LocalePolicyJurisdictionPublicationPageDto,
            LocalePolicyJurisdictionPublicationPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  LocalePolicyJurisdictionPublicationPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<LocalePolicyJurisdictionPublicationDto> get data;

  @BuiltValueField(wireName: r'meta')
  LocalePolicyPageMetaDto get meta;

  LocalePolicyJurisdictionPublicationPageDto._();

  factory LocalePolicyJurisdictionPublicationPageDto(
          [void updates(LocalePolicyJurisdictionPublicationPageDtoBuilder b)]) =
      _$LocalePolicyJurisdictionPublicationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyJurisdictionPublicationPageDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyJurisdictionPublicationPageDto>
      get serializer =>
          _$LocalePolicyJurisdictionPublicationPageDtoSerializer();
}

class _$LocalePolicyJurisdictionPublicationPageDtoSerializer
    implements PrimitiveSerializer<LocalePolicyJurisdictionPublicationPageDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyJurisdictionPublicationPageDto,
    _$LocalePolicyJurisdictionPublicationPageDto
  ];

  @override
  final String wireName = r'LocalePolicyJurisdictionPublicationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyJurisdictionPublicationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(
          LocalePolicyJurisdictionPublicationPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(LocalePolicyJurisdictionPublicationDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LocalePolicyPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LocalePolicyJurisdictionPublicationPageDto object, {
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
    required LocalePolicyJurisdictionPublicationPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                LocalePolicyJurisdictionPublicationPageDtoPaginationEnum),
          ) as LocalePolicyJurisdictionPublicationPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(LocalePolicyJurisdictionPublicationDto)]),
          ) as BuiltList<LocalePolicyJurisdictionPublicationDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LocalePolicyPageMetaDto),
          ) as LocalePolicyPageMetaDto;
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
  LocalePolicyJurisdictionPublicationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyJurisdictionPublicationPageDtoBuilder();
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

class LocalePolicyJurisdictionPublicationPageDtoPaginationEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LocalePolicyJurisdictionPublicationPageDtoPaginationEnum
      LIVE_KEYSET =
      _$localePolicyJurisdictionPublicationPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LocalePolicyJurisdictionPublicationPageDtoPaginationEnum>
      get serializer =>
          _$localePolicyJurisdictionPublicationPageDtoPaginationEnumSerializer;

  const LocalePolicyJurisdictionPublicationPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<LocalePolicyJurisdictionPublicationPageDtoPaginationEnum>
      get values =>
          _$localePolicyJurisdictionPublicationPageDtoPaginationEnumValues;
  static LocalePolicyJurisdictionPublicationPageDtoPaginationEnum valueOf(
          String name) =>
      _$localePolicyJurisdictionPublicationPageDtoPaginationEnumValueOf(name);
}
