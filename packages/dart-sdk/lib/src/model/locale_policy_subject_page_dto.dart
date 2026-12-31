//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/locale_policy_subject_dto.dart';
import 'package:brightpath_api/src/model/locale_policy_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'locale_policy_subject_page_dto.g.dart';

/// LocalePolicySubjectPageDto
///
/// Properties:
/// * [pagination] - Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LocalePolicySubjectPageDto
    implements
        Built<LocalePolicySubjectPageDto, LocalePolicySubjectPageDtoBuilder> {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueField(wireName: r'pagination')
  LocalePolicySubjectPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<LocalePolicySubjectDto> get data;

  @BuiltValueField(wireName: r'meta')
  LocalePolicyPageMetaDto get meta;

  LocalePolicySubjectPageDto._();

  factory LocalePolicySubjectPageDto(
          [void updates(LocalePolicySubjectPageDtoBuilder b)]) =
      _$LocalePolicySubjectPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LocalePolicySubjectPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LocalePolicySubjectPageDto> get serializer =>
      _$LocalePolicySubjectPageDtoSerializer();
}

class _$LocalePolicySubjectPageDtoSerializer
    implements PrimitiveSerializer<LocalePolicySubjectPageDto> {
  @override
  final Iterable<Type> types = const [
    LocalePolicySubjectPageDto,
    _$LocalePolicySubjectPageDto
  ];

  @override
  final String wireName = r'LocalePolicySubjectPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LocalePolicySubjectPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(LocalePolicySubjectPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(LocalePolicySubjectDto)]),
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
    LocalePolicySubjectPageDto object, {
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
    required LocalePolicySubjectPageDtoBuilder result,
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
                const FullType(LocalePolicySubjectPageDtoPaginationEnum),
          ) as LocalePolicySubjectPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(LocalePolicySubjectDto)]),
          ) as BuiltList<LocalePolicySubjectDto>;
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
  LocalePolicySubjectPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LocalePolicySubjectPageDtoBuilder();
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

class LocalePolicySubjectPageDtoPaginationEnum extends EnumClass {
  /// Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const LocalePolicySubjectPageDtoPaginationEnum LIVE_KEYSET =
      _$localePolicySubjectPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<LocalePolicySubjectPageDtoPaginationEnum> get serializer =>
      _$localePolicySubjectPageDtoPaginationEnumSerializer;

  const LocalePolicySubjectPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<LocalePolicySubjectPageDtoPaginationEnum> get values =>
      _$localePolicySubjectPageDtoPaginationEnumValues;
  static LocalePolicySubjectPageDtoPaginationEnum valueOf(String name) =>
      _$localePolicySubjectPageDtoPaginationEnumValueOf(name);
}
