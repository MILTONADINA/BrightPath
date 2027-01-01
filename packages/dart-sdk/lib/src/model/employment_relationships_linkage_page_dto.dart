//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/employment_relationships_linkage_view_dto.dart';
import 'package:brightpath_api/src/model/employment_relationships_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'employment_relationships_linkage_page_dto.g.dart';

/// EmploymentRelationshipsLinkagePageDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class EmploymentRelationshipsLinkagePageDto
    implements
        Built<EmploymentRelationshipsLinkagePageDto,
            EmploymentRelationshipsLinkagePageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  EmploymentRelationshipsLinkagePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<EmploymentRelationshipsLinkageViewDto> get data;

  @BuiltValueField(wireName: r'meta')
  EmploymentRelationshipsPageMetaDto get meta;

  EmploymentRelationshipsLinkagePageDto._();

  factory EmploymentRelationshipsLinkagePageDto(
          [void updates(EmploymentRelationshipsLinkagePageDtoBuilder b)]) =
      _$EmploymentRelationshipsLinkagePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmploymentRelationshipsLinkagePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmploymentRelationshipsLinkagePageDto> get serializer =>
      _$EmploymentRelationshipsLinkagePageDtoSerializer();
}

class _$EmploymentRelationshipsLinkagePageDtoSerializer
    implements PrimitiveSerializer<EmploymentRelationshipsLinkagePageDto> {
  @override
  final Iterable<Type> types = const [
    EmploymentRelationshipsLinkagePageDto,
    _$EmploymentRelationshipsLinkagePageDto
  ];

  @override
  final String wireName = r'EmploymentRelationshipsLinkagePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmploymentRelationshipsLinkagePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(EmploymentRelationshipsLinkagePageDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(EmploymentRelationshipsLinkageViewDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(EmploymentRelationshipsPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EmploymentRelationshipsLinkagePageDto object, {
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
    required EmploymentRelationshipsLinkagePageDtoBuilder result,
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
                EmploymentRelationshipsLinkagePageDtoPaginationEnum),
          ) as EmploymentRelationshipsLinkagePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(EmploymentRelationshipsLinkageViewDto)]),
          ) as BuiltList<EmploymentRelationshipsLinkageViewDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(EmploymentRelationshipsPageMetaDto),
          ) as EmploymentRelationshipsPageMetaDto;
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
  EmploymentRelationshipsLinkagePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmploymentRelationshipsLinkagePageDtoBuilder();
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

class EmploymentRelationshipsLinkagePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const EmploymentRelationshipsLinkagePageDtoPaginationEnum LIVE_KEYSET =
      _$employmentRelationshipsLinkagePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<EmploymentRelationshipsLinkagePageDtoPaginationEnum>
      get serializer =>
          _$employmentRelationshipsLinkagePageDtoPaginationEnumSerializer;

  const EmploymentRelationshipsLinkagePageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<EmploymentRelationshipsLinkagePageDtoPaginationEnum>
      get values => _$employmentRelationshipsLinkagePageDtoPaginationEnumValues;
  static EmploymentRelationshipsLinkagePageDtoPaginationEnum valueOf(
          String name) =>
      _$employmentRelationshipsLinkagePageDtoPaginationEnumValueOf(name);
}
