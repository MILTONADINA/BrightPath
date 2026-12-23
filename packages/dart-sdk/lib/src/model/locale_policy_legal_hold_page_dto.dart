//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/locale_policy_legal_hold_dto.dart';
import 'package:brightpath_api/src/model/locale_policy_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_legal_hold_page_dto.g.dart';

/// LocalePolicyLegalHoldPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LocalePolicyLegalHoldPageDto
    implements
        Built<LocalePolicyLegalHoldPageDto,
            LocalePolicyLegalHoldPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  LocalePolicyLegalHoldPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<LocalePolicyLegalHoldDto> get data;

  @BuiltValueField(wireName: r'meta')
  LocalePolicyPageMetaDto get meta;

  LocalePolicyLegalHoldPageDto._();

  factory LocalePolicyLegalHoldPageDto(
          [void updates(LocalePolicyLegalHoldPageDtoBuilder b)]) =
      _$LocalePolicyLegalHoldPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyLegalHoldPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyLegalHoldPageDto> get serializer =>
      _$LocalePolicyLegalHoldPageDtoSerializer();
}

class _$LocalePolicyLegalHoldPageDtoSerializer
    implements PrimitiveSerializer<LocalePolicyLegalHoldPageDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyLegalHoldPageDto,
    _$LocalePolicyLegalHoldPageDto
  ];

  @override
  final String wireName = r'LocalePolicyLegalHoldPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyLegalHoldPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(LocalePolicyLegalHoldPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(LocalePolicyLegalHoldDto)]),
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
    LocalePolicyLegalHoldPageDto object, {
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
    required LocalePolicyLegalHoldPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(LocalePolicyLegalHoldPageDtoPaginationEnum),
          ) as LocalePolicyLegalHoldPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(LocalePolicyLegalHoldDto)]),
          ) as BuiltList<LocalePolicyLegalHoldDto>;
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
  LocalePolicyLegalHoldPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyLegalHoldPageDtoBuilder();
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

class LocalePolicyLegalHoldPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LocalePolicyLegalHoldPageDtoPaginationEnum LIVE_KEYSET =
      _$localePolicyLegalHoldPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LocalePolicyLegalHoldPageDtoPaginationEnum>
      get serializer => _$localePolicyLegalHoldPageDtoPaginationEnumSerializer;

  const LocalePolicyLegalHoldPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<LocalePolicyLegalHoldPageDtoPaginationEnum> get values =>
      _$localePolicyLegalHoldPageDtoPaginationEnumValues;
  static LocalePolicyLegalHoldPageDtoPaginationEnum valueOf(String name) =>
      _$localePolicyLegalHoldPageDtoPaginationEnumValueOf(name);
}
