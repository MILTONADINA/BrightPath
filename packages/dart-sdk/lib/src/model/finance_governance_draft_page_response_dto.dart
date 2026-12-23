//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_governance_draft_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_governance_draft_page_response_dto.g.dart';

/// FinanceGovernanceDraftPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [pagination]
@BuiltValue()
abstract class FinanceGovernanceDraftPageResponseDto
    implements
        Built<FinanceGovernanceDraftPageResponseDto,
            FinanceGovernanceDraftPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<FinanceGovernanceDraftResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  FinancePageMetaDto get meta;

  @BuiltValueField(wireName: r'pagination')
  FinanceGovernanceDraftPageResponseDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  FinanceGovernanceDraftPageResponseDto._();

  factory FinanceGovernanceDraftPageResponseDto(
          [void updates(FinanceGovernanceDraftPageResponseDtoBuilder b)]) =
      _$FinanceGovernanceDraftPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceGovernanceDraftPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceGovernanceDraftPageResponseDto> get serializer =>
      _$FinanceGovernanceDraftPageResponseDtoSerializer();
}

class _$FinanceGovernanceDraftPageResponseDtoSerializer
    implements PrimitiveSerializer<FinanceGovernanceDraftPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceGovernanceDraftPageResponseDto,
    _$FinanceGovernanceDraftPageResponseDto
  ];

  @override
  final String wireName = r'FinanceGovernanceDraftPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceGovernanceDraftPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(
          BuiltList, [FullType(FinanceGovernanceDraftResponseDto)]),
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
          const FullType(FinanceGovernanceDraftPageResponseDtoPaginationEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceGovernanceDraftPageResponseDto object, {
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
    required FinanceGovernanceDraftPageResponseDtoBuilder result,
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
                BuiltList, [FullType(FinanceGovernanceDraftResponseDto)]),
          ) as BuiltList<FinanceGovernanceDraftResponseDto>;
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
                FinanceGovernanceDraftPageResponseDtoPaginationEnum),
          ) as FinanceGovernanceDraftPageResponseDtoPaginationEnum;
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
  FinanceGovernanceDraftPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceGovernanceDraftPageResponseDtoBuilder();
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

class FinanceGovernanceDraftPageResponseDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const FinanceGovernanceDraftPageResponseDtoPaginationEnum LIVE_KEYSET =
      _$financeGovernanceDraftPageResponseDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<FinanceGovernanceDraftPageResponseDtoPaginationEnum>
      get serializer =>
          _$financeGovernanceDraftPageResponseDtoPaginationEnumSerializer;

  const FinanceGovernanceDraftPageResponseDtoPaginationEnum._(String name)
      : super(name);

  static BuiltSet<FinanceGovernanceDraftPageResponseDtoPaginationEnum>
      get values => _$financeGovernanceDraftPageResponseDtoPaginationEnumValues;
  static FinanceGovernanceDraftPageResponseDtoPaginationEnum valueOf(
          String name) =>
      _$financeGovernanceDraftPageResponseDtoPaginationEnumValueOf(name);
}
