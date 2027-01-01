//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/recruitment_offer_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_offer_page_dto.g.dart';

/// RecruitmentOfferPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [hasMore]
/// * [nextAfter]
@BuiltValue()
abstract class RecruitmentOfferPageDto
    implements Built<RecruitmentOfferPageDto, RecruitmentOfferPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  RecruitmentOfferPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<RecruitmentOfferViewDto> get data;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_after')
  String? get nextAfter;

  RecruitmentOfferPageDto._();

  factory RecruitmentOfferPageDto(
          [void updates(RecruitmentOfferPageDtoBuilder b)]) =
      _$RecruitmentOfferPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentOfferPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentOfferPageDto> get serializer =>
      _$RecruitmentOfferPageDtoSerializer();
}

class _$RecruitmentOfferPageDtoSerializer
    implements PrimitiveSerializer<RecruitmentOfferPageDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentOfferPageDto,
    _$RecruitmentOfferPageDto
  ];

  @override
  final String wireName = r'RecruitmentOfferPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentOfferPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(RecruitmentOfferPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(RecruitmentOfferViewDto)]),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'next_after';
    yield object.nextAfter == null
        ? null
        : serializers.serialize(
            object.nextAfter,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentOfferPageDto object, {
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
    required RecruitmentOfferPageDtoBuilder result,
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
                const FullType(RecruitmentOfferPageDtoPaginationEnum),
          ) as RecruitmentOfferPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(RecruitmentOfferViewDto)]),
          ) as BuiltList<RecruitmentOfferViewDto>;
          result.data.replace(valueDes);
          break;
        case r'has_more':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        case r'next_after':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextAfter = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentOfferPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentOfferPageDtoBuilder();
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

class RecruitmentOfferPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RecruitmentOfferPageDtoPaginationEnum LIVE_KEYSET =
      _$recruitmentOfferPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<RecruitmentOfferPageDtoPaginationEnum> get serializer =>
      _$recruitmentOfferPageDtoPaginationEnumSerializer;

  const RecruitmentOfferPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<RecruitmentOfferPageDtoPaginationEnum> get values =>
      _$recruitmentOfferPageDtoPaginationEnumValues;
  static RecruitmentOfferPageDtoPaginationEnum valueOf(String name) =>
      _$recruitmentOfferPageDtoPaginationEnumValueOf(name);
}
