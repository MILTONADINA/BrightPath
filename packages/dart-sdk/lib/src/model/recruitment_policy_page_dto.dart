//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/recruitment_policy_list_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/recruitment_policy_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_policy_page_dto.g.dart';

/// RecruitmentPolicyPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class RecruitmentPolicyPageDto
    implements
        Built<RecruitmentPolicyPageDto, RecruitmentPolicyPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  RecruitmentPolicyPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<RecruitmentPolicyViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  RecruitmentPolicyListMetaDto get meta;

  RecruitmentPolicyPageDto._();

  factory RecruitmentPolicyPageDto(
          [void updates(RecruitmentPolicyPageDtoBuilder b)]) =
      _$RecruitmentPolicyPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentPolicyPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentPolicyPageDto> get serializer =>
      _$RecruitmentPolicyPageDtoSerializer();
}

class _$RecruitmentPolicyPageDtoSerializer
    implements PrimitiveSerializer<RecruitmentPolicyPageDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentPolicyPageDto,
    _$RecruitmentPolicyPageDto
  ];

  @override
  final String wireName = r'RecruitmentPolicyPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentPolicyPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(RecruitmentPolicyPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(RecruitmentPolicyViewDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(RecruitmentPolicyListMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentPolicyPageDto object, {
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
    required RecruitmentPolicyPageDtoBuilder result,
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
                const FullType(RecruitmentPolicyPageDtoPaginationEnum),
          ) as RecruitmentPolicyPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(RecruitmentPolicyViewDto)]),
          ) as BuiltList<RecruitmentPolicyViewDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RecruitmentPolicyListMetaDto),
          ) as RecruitmentPolicyListMetaDto;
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
  RecruitmentPolicyPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentPolicyPageDtoBuilder();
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

class RecruitmentPolicyPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RecruitmentPolicyPageDtoPaginationEnum LIVE_KEYSET =
      _$recruitmentPolicyPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<RecruitmentPolicyPageDtoPaginationEnum> get serializer =>
      _$recruitmentPolicyPageDtoPaginationEnumSerializer;

  const RecruitmentPolicyPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<RecruitmentPolicyPageDtoPaginationEnum> get values =>
      _$recruitmentPolicyPageDtoPaginationEnumValues;
  static RecruitmentPolicyPageDtoPaginationEnum valueOf(String name) =>
      _$recruitmentPolicyPageDtoPaginationEnumValueOf(name);
}
