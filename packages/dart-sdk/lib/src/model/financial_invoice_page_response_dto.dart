//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/financial_invoice_page_item_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_generation_page_meta_dto.dart';
import 'package:brightpath_api/src/model/identity_payer_item_refusal_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'financial_invoice_page_response_dto.g.dart';

/// FinancialInvoicePageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
/// * [payerItemRefusals] - FR-021 / US-21.9: per-item payer refusals, present only for an end-user payer read with identity.relationships ON.
@BuiltValue()
abstract class FinancialInvoicePageResponseDto
    implements
        Built<
          FinancialInvoicePageResponseDto,
          FinancialInvoicePageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<FinancialInvoicePageItemResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  FinanceGenerationPageMetaDto get meta;

  /// FR-021 / US-21.9: per-item payer refusals, present only for an end-user payer read with identity.relationships ON.
  @BuiltValueField(wireName: r'payer_item_refusals')
  BuiltList<IdentityPayerItemRefusalDto>? get payerItemRefusals;

  FinancialInvoicePageResponseDto._();

  factory FinancialInvoicePageResponseDto([
    void updates(FinancialInvoicePageResponseDtoBuilder b),
  ]) = _$FinancialInvoicePageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinancialInvoicePageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinancialInvoicePageResponseDto> get serializer =>
      _$FinancialInvoicePageResponseDtoSerializer();
}

class _$FinancialInvoicePageResponseDtoSerializer
    implements PrimitiveSerializer<FinancialInvoicePageResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinancialInvoicePageResponseDto,
    _$FinancialInvoicePageResponseDto,
  ];

  @override
  final String wireName = r'FinancialInvoicePageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinancialInvoicePageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(FinancialInvoicePageItemResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(FinanceGenerationPageMetaDto),
    );
    if (object.payerItemRefusals != null) {
      yield r'payer_item_refusals';
      yield serializers.serialize(
        object.payerItemRefusals,
        specifiedType: const FullType(BuiltList, [
          FullType(IdentityPayerItemRefusalDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    FinancialInvoicePageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required FinancialInvoicePageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FinancialInvoicePageItemResponseDto),
                    ]),
                  )
                  as BuiltList<FinancialInvoicePageItemResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinanceGenerationPageMetaDto),
                  )
                  as FinanceGenerationPageMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'payer_item_refusals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(IdentityPayerItemRefusalDto),
                    ]),
                  )
                  as BuiltList<IdentityPayerItemRefusalDto>;
          result.payerItemRefusals.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinancialInvoicePageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinancialInvoicePageResponseDtoBuilder();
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
