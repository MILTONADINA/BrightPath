//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/recruitment_staff_candidate_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_staff_candidate_page_dto.g.dart';

/// RecruitmentStaffCandidatePageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [nextAfter]
@BuiltValue()
abstract class RecruitmentStaffCandidatePageDto
    implements
        Built<RecruitmentStaffCandidatePageDto,
            RecruitmentStaffCandidatePageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  RecruitmentStaffCandidatePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<RecruitmentStaffCandidateDto> get data;

  @BuiltValueField(wireName: r'next_after')
  String? get nextAfter;

  RecruitmentStaffCandidatePageDto._();

  factory RecruitmentStaffCandidatePageDto(
          [void updates(RecruitmentStaffCandidatePageDtoBuilder b)]) =
      _$RecruitmentStaffCandidatePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentStaffCandidatePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentStaffCandidatePageDto> get serializer =>
      _$RecruitmentStaffCandidatePageDtoSerializer();
}

class _$RecruitmentStaffCandidatePageDtoSerializer
    implements PrimitiveSerializer<RecruitmentStaffCandidatePageDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentStaffCandidatePageDto,
    _$RecruitmentStaffCandidatePageDto
  ];

  @override
  final String wireName = r'RecruitmentStaffCandidatePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentStaffCandidatePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(RecruitmentStaffCandidatePageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(RecruitmentStaffCandidateDto)]),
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
    RecruitmentStaffCandidatePageDto object, {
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
    required RecruitmentStaffCandidatePageDtoBuilder result,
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
                const FullType(RecruitmentStaffCandidatePageDtoPaginationEnum),
          ) as RecruitmentStaffCandidatePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RecruitmentStaffCandidateDto)]),
          ) as BuiltList<RecruitmentStaffCandidateDto>;
          result.data.replace(valueDes);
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
  RecruitmentStaffCandidatePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentStaffCandidatePageDtoBuilder();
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

class RecruitmentStaffCandidatePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RecruitmentStaffCandidatePageDtoPaginationEnum LIVE_KEYSET =
      _$recruitmentStaffCandidatePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<RecruitmentStaffCandidatePageDtoPaginationEnum>
      get serializer =>
          _$recruitmentStaffCandidatePageDtoPaginationEnumSerializer;

  const RecruitmentStaffCandidatePageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<RecruitmentStaffCandidatePageDtoPaginationEnum> get values =>
      _$recruitmentStaffCandidatePageDtoPaginationEnumValues;
  static RecruitmentStaffCandidatePageDtoPaginationEnum valueOf(String name) =>
      _$recruitmentStaffCandidatePageDtoPaginationEnumValueOf(name);
}
