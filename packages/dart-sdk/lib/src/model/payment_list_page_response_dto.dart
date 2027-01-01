//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_generation_page_meta_dto.dart';
import 'package:brightpath_api/src/model/payment_export_page_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_list_page_response_dto.g.dart';

/// PaymentListPageResponseDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class PaymentListPageResponseDto
    implements
        Built<PaymentListPageResponseDto, PaymentListPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  PaymentListPageResponseDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<PaymentExportPageItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  FinanceGenerationPageMetaDto get meta;

  PaymentListPageResponseDto._();

  factory PaymentListPageResponseDto(
          [void updates(PaymentListPageResponseDtoBuilder b)]) =
      _$PaymentListPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentListPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentListPageResponseDto> get serializer =>
      _$PaymentListPageResponseDtoSerializer();
}

class _$PaymentListPageResponseDtoSerializer
    implements PrimitiveSerializer<PaymentListPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    PaymentListPageResponseDto,
    _$PaymentListPageResponseDto
  ];

  @override
  final String wireName = r'PaymentListPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentListPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(PaymentListPageResponseDtoPaginationEnum),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(PaymentExportPageItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(FinanceGenerationPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentListPageResponseDto object, {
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
    required PaymentListPageResponseDtoBuilder result,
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
                const FullType(PaymentListPageResponseDtoPaginationEnum),
          ) as PaymentListPageResponseDtoPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(PaymentExportPageItemDto)]),
          ) as BuiltList<PaymentExportPageItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(FinanceGenerationPageMetaDto),
          ) as FinanceGenerationPageMetaDto;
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
  PaymentListPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentListPageResponseDtoBuilder();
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

class PaymentListPageResponseDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const PaymentListPageResponseDtoPaginationEnum LIVE_KEYSET =
      _$paymentListPageResponseDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<PaymentListPageResponseDtoPaginationEnum> get serializer =>
      _$paymentListPageResponseDtoPaginationEnumSerializer;

  const PaymentListPageResponseDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<PaymentListPageResponseDtoPaginationEnum> get values =>
      _$paymentListPageResponseDtoPaginationEnumValues;
  static PaymentListPageResponseDtoPaginationEnum valueOf(String name) =>
      _$paymentListPageResponseDtoPaginationEnumValueOf(name);
}
