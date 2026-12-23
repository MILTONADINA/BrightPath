//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/locale_policy_legal_hold_draft_dto.dart';
import 'package:brightpath_api/src/model/locale_policy_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_legal_hold_draft_page_dto.g.dart';

/// LocalePolicyLegalHoldDraftPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LocalePolicyLegalHoldDraftPageDto
    implements
        Built<LocalePolicyLegalHoldDraftPageDto,
            LocalePolicyLegalHoldDraftPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  LocalePolicyLegalHoldDraftPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<LocalePolicyLegalHoldDraftDto> get data;

  @BuiltValueField(wireName: r'meta')
  LocalePolicyPageMetaDto get meta;

  LocalePolicyLegalHoldDraftPageDto._();

  factory LocalePolicyLegalHoldDraftPageDto(
          [void updates(LocalePolicyLegalHoldDraftPageDtoBuilder b)]) =
      _$LocalePolicyLegalHoldDraftPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicyLegalHoldDraftPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicyLegalHoldDraftPageDto> get serializer =>
      _$LocalePolicyLegalHoldDraftPageDtoSerializer();
}

class _$LocalePolicyLegalHoldDraftPageDtoSerializer
    implements PrimitiveSerializer<LocalePolicyLegalHoldDraftPageDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicyLegalHoldDraftPageDto,
    _$LocalePolicyLegalHoldDraftPageDto
  ];

  @override
  final String wireName = r'LocalePolicyLegalHoldDraftPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicyLegalHoldDraftPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(LocalePolicyLegalHoldDraftPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(LocalePolicyLegalHoldDraftDto)]),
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
    LocalePolicyLegalHoldDraftPageDto object, {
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
    required LocalePolicyLegalHoldDraftPageDtoBuilder result,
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
                const FullType(LocalePolicyLegalHoldDraftPageDtoPaginationEnum),
          ) as LocalePolicyLegalHoldDraftPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(LocalePolicyLegalHoldDraftDto)]),
          ) as BuiltList<LocalePolicyLegalHoldDraftDto>;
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
  LocalePolicyLegalHoldDraftPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicyLegalHoldDraftPageDtoBuilder();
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

class LocalePolicyLegalHoldDraftPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LocalePolicyLegalHoldDraftPageDtoPaginationEnum LIVE_KEYSET =
      _$localePolicyLegalHoldDraftPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LocalePolicyLegalHoldDraftPageDtoPaginationEnum>
      get serializer =>
          _$localePolicyLegalHoldDraftPageDtoPaginationEnumSerializer;

  const LocalePolicyLegalHoldDraftPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<LocalePolicyLegalHoldDraftPageDtoPaginationEnum> get values =>
      _$localePolicyLegalHoldDraftPageDtoPaginationEnumValues;
  static LocalePolicyLegalHoldDraftPageDtoPaginationEnum valueOf(String name) =>
      _$localePolicyLegalHoldDraftPageDtoPaginationEnumValueOf(name);
}
