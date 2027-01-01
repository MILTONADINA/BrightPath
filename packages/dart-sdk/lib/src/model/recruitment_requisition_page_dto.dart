//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/recruitment_requisition_list_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_requisition_page_dto.g.dart';

/// RecruitmentRequisitionPageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [hasMore]
/// * [nextAfter]
@BuiltValue()
abstract class RecruitmentRequisitionPageDto
    implements
        Built<RecruitmentRequisitionPageDto,
            RecruitmentRequisitionPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  RecruitmentRequisitionPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<RecruitmentRequisitionListItemDto> get data;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_after')
  String? get nextAfter;

  RecruitmentRequisitionPageDto._();

  factory RecruitmentRequisitionPageDto(
          [void updates(RecruitmentRequisitionPageDtoBuilder b)]) =
      _$RecruitmentRequisitionPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentRequisitionPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentRequisitionPageDto> get serializer =>
      _$RecruitmentRequisitionPageDtoSerializer();
}

class _$RecruitmentRequisitionPageDtoSerializer
    implements PrimitiveSerializer<RecruitmentRequisitionPageDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentRequisitionPageDto,
    _$RecruitmentRequisitionPageDto
  ];

  @override
  final String wireName = r'RecruitmentRequisitionPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentRequisitionPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(RecruitmentRequisitionPageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(RecruitmentRequisitionListItemDto)]),
    );
    yield r'has_more';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    if (object.nextAfter != null) {
      yield r'next_after';
      yield serializers.serialize(
        object.nextAfter,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentRequisitionPageDto object, {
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
    required RecruitmentRequisitionPageDtoBuilder result,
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
                const FullType(RecruitmentRequisitionPageDtoPaginationEnum),
          ) as RecruitmentRequisitionPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RecruitmentRequisitionListItemDto)]),
          ) as BuiltList<RecruitmentRequisitionListItemDto>;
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
  RecruitmentRequisitionPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentRequisitionPageDtoBuilder();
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

class RecruitmentRequisitionPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RecruitmentRequisitionPageDtoPaginationEnum LIVE_KEYSET =
      _$recruitmentRequisitionPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<RecruitmentRequisitionPageDtoPaginationEnum>
      get serializer => _$recruitmentRequisitionPageDtoPaginationEnumSerializer;

  const RecruitmentRequisitionPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<RecruitmentRequisitionPageDtoPaginationEnum> get values =>
      _$recruitmentRequisitionPageDtoPaginationEnumValues;
  static RecruitmentRequisitionPageDtoPaginationEnum valueOf(String name) =>
      _$recruitmentRequisitionPageDtoPaginationEnumValueOf(name);
}
