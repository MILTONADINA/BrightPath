//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/research_catalogue_activation_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/research_catalogue_choice_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_catalogue_activation_page_dto.g.dart';

/// ResearchCatalogueActivationPageDto
///
/// Properties:
/// * [choices]
/// * [items]
/// * [pagination]
/// * [limit]
/// * [nextCursor]
@BuiltValue()
abstract class ResearchCatalogueActivationPageDto
    implements
        Built<ResearchCatalogueActivationPageDto,
            ResearchCatalogueActivationPageDtoBuilder> {
  @BuiltValueField(wireName: r'choices')
  BuiltList<ResearchCatalogueChoiceDto> get choices;

  @BuiltValueField(wireName: r'items')
  BuiltList<ResearchCatalogueActivationDto> get items;

  @BuiltValueField(wireName: r'pagination')
  ResearchCatalogueActivationPageDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  ResearchCatalogueActivationPageDto._();

  factory ResearchCatalogueActivationPageDto(
          [void updates(ResearchCatalogueActivationPageDtoBuilder b)]) =
      _$ResearchCatalogueActivationPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchCatalogueActivationPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchCatalogueActivationPageDto> get serializer =>
      _$ResearchCatalogueActivationPageDtoSerializer();
}

class _$ResearchCatalogueActivationPageDtoSerializer
    implements PrimitiveSerializer<ResearchCatalogueActivationPageDto> {
  @override
  final Iterable<Type> types = const [
    ResearchCatalogueActivationPageDto,
    _$ResearchCatalogueActivationPageDto
  ];

  @override
  final String wireName = r'ResearchCatalogueActivationPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchCatalogueActivationPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'choices';
    yield serializers.serialize(
      object.choices,
      specifiedType:
          const FullType(BuiltList, [FullType(ResearchCatalogueChoiceDto)]),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType:
          const FullType(BuiltList, [FullType(ResearchCatalogueActivationDto)]),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(ResearchCatalogueActivationPageDtoPaginationEnum),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchCatalogueActivationPageDto object, {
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
    required ResearchCatalogueActivationPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'choices':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ResearchCatalogueChoiceDto)]),
          ) as BuiltList<ResearchCatalogueChoiceDto>;
          result.choices.replace(valueDes);
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(ResearchCatalogueActivationDto)]),
          ) as BuiltList<ResearchCatalogueActivationDto>;
          result.items.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                ResearchCatalogueActivationPageDtoPaginationEnum),
          ) as ResearchCatalogueActivationPageDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.limit = valueDes;
          break;
        case r'next_cursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchCatalogueActivationPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchCatalogueActivationPageDtoBuilder();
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

class ResearchCatalogueActivationPageDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const ResearchCatalogueActivationPageDtoPaginationEnum LIVE_KEYSET =
      _$researchCatalogueActivationPageDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<ResearchCatalogueActivationPageDtoPaginationEnum>
      get serializer =>
          _$researchCatalogueActivationPageDtoPaginationEnumSerializer;

  const ResearchCatalogueActivationPageDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<ResearchCatalogueActivationPageDtoPaginationEnum>
      get values => _$researchCatalogueActivationPageDtoPaginationEnumValues;
  static ResearchCatalogueActivationPageDtoPaginationEnum valueOf(
          String name) =>
      _$researchCatalogueActivationPageDtoPaginationEnumValueOf(name);
}
