//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_generation_page_meta_dto.dart';
import 'package:brightpath_api/src/model/financial_payment_page_item_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'financial_payment_page_response_dto.g.dart';

/// FinancialPaymentPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class FinancialPaymentPageResponseDto
    implements
        Built<
          FinancialPaymentPageResponseDto,
          FinancialPaymentPageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<FinancialPaymentPageItemResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  FinanceGenerationPageMetaDto get meta;

  FinancialPaymentPageResponseDto._();

  factory FinancialPaymentPageResponseDto([
    void updates(FinancialPaymentPageResponseDtoBuilder b),
  ]) = _$FinancialPaymentPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinancialPaymentPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinancialPaymentPageResponseDto> get serializer =>
      _$FinancialPaymentPageResponseDtoSerializer();
}

class _$FinancialPaymentPageResponseDtoSerializer
    implements PrimitiveSerializer<FinancialPaymentPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinancialPaymentPageResponseDto,
    _$FinancialPaymentPageResponseDto,
  ];

  @override
  final String wireName = r'FinancialPaymentPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinancialPaymentPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(FinancialPaymentPageItemResponseDto),
      ]),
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
    FinancialPaymentPageResponseDto object, {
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
    required FinancialPaymentPageResponseDtoBuilder result,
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
                      FullType(FinancialPaymentPageItemResponseDto),
                    ]),
                  )
                  as BuiltList<FinancialPaymentPageItemResponseDto>;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinancialPaymentPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinancialPaymentPageResponseDtoBuilder();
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
