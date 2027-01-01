//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/recruitment_appeal_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_appeal_page_dto.g.dart';

/// RecruitmentAppealPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [hasMore]
/// * [nextAfter]
@BuiltValue()
abstract class RecruitmentAppealPageDto
    implements
        Built<RecruitmentAppealPageDto, RecruitmentAppealPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  RecruitmentAppealPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<RecruitmentAppealViewDto> get data;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_after')
  String? get nextAfter;

  RecruitmentAppealPageDto._();

  factory RecruitmentAppealPageDto(
          [void updates(RecruitmentAppealPageDtoBuilder b)]) =
      _$RecruitmentAppealPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentAppealPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentAppealPageDto> get serializer =>
      _$RecruitmentAppealPageDtoSerializer();
}

class _$RecruitmentAppealPageDtoSerializer
    implements PrimitiveSerializer<RecruitmentAppealPageDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentAppealPageDto,
    _$RecruitmentAppealPageDto
  ];

  @override
  final String wireName = r'RecruitmentAppealPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentAppealPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(RecruitmentAppealPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(RecruitmentAppealViewDto)]),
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
    RecruitmentAppealPageDto object, {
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
    required RecruitmentAppealPageDtoBuilder result,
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
                const FullType(RecruitmentAppealPageDtoPaginationEnum),
          ) as RecruitmentAppealPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(RecruitmentAppealViewDto)]),
          ) as BuiltList<RecruitmentAppealViewDto>;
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
  RecruitmentAppealPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentAppealPageDtoBuilder();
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

class RecruitmentAppealPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RecruitmentAppealPageDtoPaginationEnum LIVE_KEYSET =
      _$recruitmentAppealPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<RecruitmentAppealPageDtoPaginationEnum> get serializer =>
      _$recruitmentAppealPageDtoPaginationEnumSerializer;

  const RecruitmentAppealPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<RecruitmentAppealPageDtoPaginationEnum> get values =>
      _$recruitmentAppealPageDtoPaginationEnumValues;
  static RecruitmentAppealPageDtoPaginationEnum valueOf(String name) =>
      _$recruitmentAppealPageDtoPaginationEnumValueOf(name);
}
