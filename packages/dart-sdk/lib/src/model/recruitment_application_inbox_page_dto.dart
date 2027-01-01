//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/recruitment_application_inbox_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_application_inbox_page_dto.g.dart';

/// RecruitmentApplicationInboxPageDto
///
/// Properties:
/// * [pagination]
/// * [requisitionId]
/// * [requisitionRevision]
/// * [data]
/// * [hasMore]
/// * [nextAfter]
@BuiltValue()
abstract class RecruitmentApplicationInboxPageDto
    implements
        Built<RecruitmentApplicationInboxPageDto,
            RecruitmentApplicationInboxPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  RecruitmentApplicationInboxPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'requisition_id')
  String get requisitionId;

  @BuiltValueField(wireName: r'requisition_revision')
  num get requisitionRevision;

  @BuiltValueField(wireName: r'data')
  BuiltList<RecruitmentApplicationInboxItemDto> get data;

  @BuiltValueField(wireName: r'has_more')
  bool get hasMore;

  @BuiltValueField(wireName: r'next_after')
  String? get nextAfter;

  RecruitmentApplicationInboxPageDto._();

  factory RecruitmentApplicationInboxPageDto(
          [void updates(RecruitmentApplicationInboxPageDtoBuilder b)]) =
      _$RecruitmentApplicationInboxPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentApplicationInboxPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentApplicationInboxPageDto> get serializer =>
      _$RecruitmentApplicationInboxPageDtoSerializer();
}

class _$RecruitmentApplicationInboxPageDtoSerializer
    implements PrimitiveSerializer<RecruitmentApplicationInboxPageDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentApplicationInboxPageDto,
    _$RecruitmentApplicationInboxPageDto
  ];

  @override
  final String wireName = r'RecruitmentApplicationInboxPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentApplicationInboxPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(RecruitmentApplicationInboxPageDtoPaginationEnum),
    );
    yield r'requisition_id';
    yield serializers.serialize(
      object.requisitionId,
      specifiedType: const FullType(String),
    );
    yield r'requisition_revision';
    yield serializers.serialize(
      object.requisitionRevision,
      specifiedType: const FullType(num),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(RecruitmentApplicationInboxItemDto)]),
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
    RecruitmentApplicationInboxPageDto object, {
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
    required RecruitmentApplicationInboxPageDtoBuilder result,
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
                RecruitmentApplicationInboxPageDtoPaginationEnum),
          ) as RecruitmentApplicationInboxPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'requisition_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.requisitionId = valueDes;
          break;
        case r'requisition_revision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.requisitionRevision = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(RecruitmentApplicationInboxItemDto)]),
          ) as BuiltList<RecruitmentApplicationInboxItemDto>;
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
  RecruitmentApplicationInboxPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentApplicationInboxPageDtoBuilder();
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

class RecruitmentApplicationInboxPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const RecruitmentApplicationInboxPageDtoPaginationEnum LIVE_KEYSET =
      _$recruitmentApplicationInboxPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<RecruitmentApplicationInboxPageDtoPaginationEnum>
      get serializer =>
          _$recruitmentApplicationInboxPageDtoPaginationEnumSerializer;

  const RecruitmentApplicationInboxPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<RecruitmentApplicationInboxPageDtoPaginationEnum>
      get values => _$recruitmentApplicationInboxPageDtoPaginationEnumValues;
  static RecruitmentApplicationInboxPageDtoPaginationEnum valueOf(
          String name) =>
      _$recruitmentApplicationInboxPageDtoPaginationEnumValueOf(name);
}
