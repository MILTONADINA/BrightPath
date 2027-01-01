//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/structure_option_dto.dart';
import 'package:brightpath_api/src/model/structure_page_info_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'structure_options_page_dto.g.dart';

/// StructureOptionsPageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [pageInfo]
@BuiltValue()
abstract class StructureOptionsPageDto
    implements Built<StructureOptionsPageDto, StructureOptionsPageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  StructureOptionsPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<StructureOptionDto> get items;

  @BuiltValueField(wireName: r'pageInfo')
  StructurePageInfoDto get pageInfo;

  StructureOptionsPageDto._();

  factory StructureOptionsPageDto(
          [void updates(StructureOptionsPageDtoBuilder b)]) =
      _$StructureOptionsPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StructureOptionsPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StructureOptionsPageDto> get serializer =>
      _$StructureOptionsPageDtoSerializer();
}

class _$StructureOptionsPageDtoSerializer
    implements PrimitiveSerializer<StructureOptionsPageDto> {
  @override
  final Iterable<Type> types = const [
    StructureOptionsPageDto,
    _$StructureOptionsPageDto
  ];

  @override
  final String wireName = r'StructureOptionsPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StructureOptionsPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(StructureOptionsPageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(StructureOptionDto)]),
    );
    yield r'pageInfo';
    yield serializers.serialize(
      object.pageInfo,
      specifiedType: const FullType(StructurePageInfoDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StructureOptionsPageDto object, {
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
    required StructureOptionsPageDtoBuilder result,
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
                const FullType(StructureOptionsPageDtoPaginationEnum),
          ) as StructureOptionsPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(StructureOptionDto)]),
          ) as BuiltList<StructureOptionDto>;
          result.items.replace(valueDes);
          break;
        case r'pageInfo':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(StructurePageInfoDto),
          ) as StructurePageInfoDto;
          result.pageInfo.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StructureOptionsPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StructureOptionsPageDtoBuilder();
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

class StructureOptionsPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const StructureOptionsPageDtoPaginationEnum LIVE_KEYSET =
      _$structureOptionsPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<StructureOptionsPageDtoPaginationEnum> get serializer =>
      _$structureOptionsPageDtoPaginationEnumSerializer;

  const StructureOptionsPageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<StructureOptionsPageDtoPaginationEnum> get values =>
      _$structureOptionsPageDtoPaginationEnumValues;
  static StructureOptionsPageDtoPaginationEnum valueOf(String name) =>
      _$structureOptionsPageDtoPaginationEnumValueOf(name);
}
