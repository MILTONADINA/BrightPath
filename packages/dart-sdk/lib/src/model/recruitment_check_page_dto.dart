//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/recruitment_check_view_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_check_page_dto.g.dart';

/// RecruitmentCheckPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [hasMore]
/// * [nextAfter]
@BuiltValue()
abstract class RecruitmentCheckPageDto
    implements Built<RecruitmentCheckPageDto, RecruitmentCheckPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  RecruitmentCheckPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<RecruitmentCheckViewDto> get data;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_after')
  String? get nextAfter;

  RecruitmentCheckPageDto._();

  factory RecruitmentCheckPageDto(
          [void updates(RecruitmentCheckPageDtoBuilder b)]) =
      _$RecruitmentCheckPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentCheckPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentCheckPageDto> get serializer =>
      _$RecruitmentCheckPageDtoSerializer();
}

class _$RecruitmentCheckPageDtoSerializer
    implements PrimitiveSerializer<RecruitmentCheckPageDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentCheckPageDto,
    _$RecruitmentCheckPageDto
  ];

  @override
  final String wireName = r'RecruitmentCheckPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentCheckPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(RecruitmentCheckPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(RecruitmentCheckViewDto)]),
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
    RecruitmentCheckPageDto object, {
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
    required RecruitmentCheckPageDtoBuilder result,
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
                const FullType(RecruitmentCheckPageDtoPaginationEnum),
          ) as RecruitmentCheckPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(RecruitmentCheckViewDto)]),
          ) as BuiltList<RecruitmentCheckViewDto>;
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
  RecruitmentCheckPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentCheckPageDtoBuilder();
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

class RecruitmentCheckPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RecruitmentCheckPageDtoPaginationEnum LIVE_KEYSET =
      _$recruitmentCheckPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<RecruitmentCheckPageDtoPaginationEnum> get serializer =>
      _$recruitmentCheckPageDtoPaginationEnumSerializer;

  const RecruitmentCheckPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<RecruitmentCheckPageDtoPaginationEnum> get values =>
      _$recruitmentCheckPageDtoPaginationEnumValues;
  static RecruitmentCheckPageDtoPaginationEnum valueOf(String name) =>
      _$recruitmentCheckPageDtoPaginationEnumValueOf(name);
}
