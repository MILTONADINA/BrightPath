//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/plan_catalogue_entry_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'plan_catalogue_page_dto.g.dart';

/// PlanCataloguePageDto
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [nextAfter]
@BuiltValue()
abstract class PlanCataloguePageDto
    implements Built<PlanCataloguePageDto, PlanCataloguePageDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  PlanCataloguePageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<PlanCatalogueEntryDto> get items;

  @BuiltValueField(wireName: r'next_after')
  String? get nextAfter;

  PlanCataloguePageDto._();

  factory PlanCataloguePageDto([void updates(PlanCataloguePageDtoBuilder b)]) =
      _$PlanCataloguePageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlanCataloguePageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlanCataloguePageDto> get serializer =>
      _$PlanCataloguePageDtoSerializer();
}

class _$PlanCataloguePageDtoSerializer
    implements PrimitiveSerializer<PlanCataloguePageDto> {
  @override
  final Iterable<Type> types = const [
    PlanCataloguePageDto,
    _$PlanCataloguePageDto
  ];

  @override
  final String wireName = r'PlanCataloguePageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlanCataloguePageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(PlanCataloguePageDtoPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(PlanCatalogueEntryDto)]),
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
    PlanCataloguePageDto object, {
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
    required PlanCataloguePageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PlanCataloguePageDtoPaginationEnum),
          ) as PlanCataloguePageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PlanCatalogueEntryDto)]),
          ) as BuiltList<PlanCatalogueEntryDto>;
          result.items.replace(valueDes);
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
  PlanCataloguePageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlanCataloguePageDtoBuilder();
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

class PlanCataloguePageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const PlanCataloguePageDtoPaginationEnum LIVE_KEYSET =
      _$planCataloguePageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<PlanCataloguePageDtoPaginationEnum> get serializer =>
      _$planCataloguePageDtoPaginationEnumSerializer;

  const PlanCataloguePageDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<PlanCataloguePageDtoPaginationEnum> get values =>
      _$planCataloguePageDtoPaginationEnumValues;
  static PlanCataloguePageDtoPaginationEnum valueOf(String name) =>
      _$planCataloguePageDtoPaginationEnumValueOf(name);
}
