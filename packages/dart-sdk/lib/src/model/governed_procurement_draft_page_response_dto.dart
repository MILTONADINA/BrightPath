//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/governed_procurement_draft_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'governed_procurement_draft_page_response_dto.g.dart';

/// GovernedProcurementDraftPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [pagination]
@BuiltValue()
abstract class GovernedProcurementDraftPageResponseDto
    implements
        Built<GovernedProcurementDraftPageResponseDto,
            GovernedProcurementDraftPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<GovernedProcurementDraftResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  FinancePageMetaDto get meta;

  @BuiltValueField(wireName: r'pagination')
  GovernedProcurementDraftPageResponseDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  GovernedProcurementDraftPageResponseDto._();

  factory GovernedProcurementDraftPageResponseDto(
          [void updates(GovernedProcurementDraftPageResponseDtoBuilder b)]) =
      _$GovernedProcurementDraftPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GovernedProcurementDraftPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GovernedProcurementDraftPageResponseDto> get serializer =>
      _$GovernedProcurementDraftPageResponseDtoSerializer();
}

class _$GovernedProcurementDraftPageResponseDtoSerializer
    implements PrimitiveSerializer<GovernedProcurementDraftPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    GovernedProcurementDraftPageResponseDto,
    _$GovernedProcurementDraftPageResponseDto
  ];

  @override
  final String wireName = r'GovernedProcurementDraftPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GovernedProcurementDraftPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(GovernedProcurementDraftResponseDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(FinancePageMetaDto),
    );
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType:
          const FullType(GovernedProcurementDraftPageResponseDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GovernedProcurementDraftPageResponseDto object, {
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
    required GovernedProcurementDraftPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltList, [FullType(GovernedProcurementDraftResponseDto)]),
          ) as BuiltList<GovernedProcurementDraftResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(FinancePageMetaDto),
          ) as FinancePageMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                GovernedProcurementDraftPageResponseDtoPaginationEnum),
          ) as GovernedProcurementDraftPageResponseDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GovernedProcurementDraftPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GovernedProcurementDraftPageResponseDtoBuilder();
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

class GovernedProcurementDraftPageResponseDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const GovernedProcurementDraftPageResponseDtoPaginationEnum
      LIVE_KEYSET =
      _$governedProcurementDraftPageResponseDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<GovernedProcurementDraftPageResponseDtoPaginationEnum>
      get serializer =>
          _$governedProcurementDraftPageResponseDtoPaginationEnumSerializer;

  const GovernedProcurementDraftPageResponseDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<GovernedProcurementDraftPageResponseDtoPaginationEnum>
      get values =>
          _$governedProcurementDraftPageResponseDtoPaginationEnumValues;
  static GovernedProcurementDraftPageResponseDtoPaginationEnum valueOf(
          String name) =>
      _$governedProcurementDraftPageResponseDtoPaginationEnumValueOf(name);
}
