//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_generation_page_meta_dto.dart';
import 'package:brightpath_api/src/model/payment_export_page_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_export_page_response_dto.g.dart';

/// PaymentExportPageResponseDto
///
/// Properties:
/// * [pagination]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class PaymentExportPageResponseDto
    implements
        Built<PaymentExportPageResponseDto,
            PaymentExportPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'pagination')
  PaymentExportPageResponseDtoPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'data')
  BuiltList<PaymentExportPageItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  FinanceGenerationPageMetaDto get meta;

  PaymentExportPageResponseDto._();

  factory PaymentExportPageResponseDto(
          [void updates(PaymentExportPageResponseDtoBuilder b)]) =
      _$PaymentExportPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentExportPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentExportPageResponseDto> get serializer =>
      _$PaymentExportPageResponseDtoSerializer();
}

class _$PaymentExportPageResponseDtoSerializer
    implements PrimitiveSerializer<PaymentExportPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    PaymentExportPageResponseDto,
    _$PaymentExportPageResponseDto
  ];

  @override
  final String wireName = r'PaymentExportPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentExportPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(PaymentExportPageResponseDtoPaginationEnum),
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
    PaymentExportPageResponseDto object, {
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
    required PaymentExportPageResponseDtoBuilder result,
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
                const FullType(PaymentExportPageResponseDtoPaginationEnum),
          ) as PaymentExportPageResponseDtoPaginationEnum;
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
  PaymentExportPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentExportPageResponseDtoBuilder();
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

class PaymentExportPageResponseDtoPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const PaymentExportPageResponseDtoPaginationEnum LIVE_KEYSET =
      _$paymentExportPageResponseDtoPaginationEnum_LIVE_KEYSET;

  static Serializer<PaymentExportPageResponseDtoPaginationEnum>
      get serializer => _$paymentExportPageResponseDtoPaginationEnumSerializer;

  const PaymentExportPageResponseDtoPaginationEnum._(String name) : super(name);

  static BuiltSet<PaymentExportPageResponseDtoPaginationEnum> get values =>
      _$paymentExportPageResponseDtoPaginationEnumValues;
  static PaymentExportPageResponseDtoPaginationEnum valueOf(String name) =>
      _$paymentExportPageResponseDtoPaginationEnumValueOf(name);
}
