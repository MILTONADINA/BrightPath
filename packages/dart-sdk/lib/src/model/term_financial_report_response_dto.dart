//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_generation_page_meta_dto.dart';
import 'package:brightpath_api/src/model/term_invoice_response_dto.dart';
import 'package:brightpath_api/src/model/term_currency_total_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'term_financial_report_response_dto.g.dart';

/// TermFinancialReportResponseDto
///
/// Properties:
/// * [totalExpected]
/// * [totalCollected]
/// * [totalOutstanding]
/// * [paidCount]
/// * [pendingCount]
/// * [overdueCount]
/// * [currency]
/// * [mixedCurrency]
/// * [collectionRate]
/// * [currencyTotals]
/// * [invoices]
/// * [meta]
@BuiltValue()
abstract class TermFinancialReportResponseDto
    implements
        Built<
          TermFinancialReportResponseDto,
          TermFinancialReportResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'totalExpected')
  String? get totalExpected;

  @BuiltValueField(wireName: r'totalCollected')
  String? get totalCollected;

  @BuiltValueField(wireName: r'totalOutstanding')
  String? get totalOutstanding;

  @BuiltValueField(wireName: r'paidCount')
  num get paidCount;

  @BuiltValueField(wireName: r'pendingCount')
  num get pendingCount;

  @BuiltValueField(wireName: r'overdueCount')
  num get overdueCount;

  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'mixedCurrency')
  bool get mixedCurrency;

  @BuiltValueField(wireName: r'collectionRate')
  String? get collectionRate;

  @BuiltValueField(wireName: r'currencyTotals')
  BuiltList<TermCurrencyTotalDto> get currencyTotals;

  @BuiltValueField(wireName: r'invoices')
  BuiltList<TermInvoiceResponseDto> get invoices;

  @BuiltValueField(wireName: r'meta')
  FinanceGenerationPageMetaDto get meta;

  TermFinancialReportResponseDto._();

  factory TermFinancialReportResponseDto([
    void updates(TermFinancialReportResponseDtoBuilder b),
  ]) = _$TermFinancialReportResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TermFinancialReportResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TermFinancialReportResponseDto> get serializer =>
      _$TermFinancialReportResponseDtoSerializer();
}

class _$TermFinancialReportResponseDtoSerializer
    implements PrimitiveSerializer<TermFinancialReportResponseDto> {
  @override
  final Iterable<Type> types = const [
    TermFinancialReportResponseDto,
    _$TermFinancialReportResponseDto,
  ];

  @override
  final String wireName = r'TermFinancialReportResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TermFinancialReportResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'totalExpected';
    yield object.totalExpected == null
        ? null
        : serializers.serialize(
            object.totalExpected,
            specifiedType: const FullType.nullable(String),
          );
    yield r'totalCollected';
    yield object.totalCollected == null
        ? null
        : serializers.serialize(
            object.totalCollected,
            specifiedType: const FullType.nullable(String),
          );
    yield r'totalOutstanding';
    yield object.totalOutstanding == null
        ? null
        : serializers.serialize(
            object.totalOutstanding,
            specifiedType: const FullType.nullable(String),
          );
    yield r'paidCount';
    yield serializers.serialize(
      object.paidCount,
      specifiedType: const FullType(num),
    );
    yield r'pendingCount';
    yield serializers.serialize(
      object.pendingCount,
      specifiedType: const FullType(num),
    );
    yield r'overdueCount';
    yield serializers.serialize(
      object.overdueCount,
      specifiedType: const FullType(num),
    );
    yield r'currency';
    yield object.currency == null
        ? null
        : serializers.serialize(
            object.currency,
            specifiedType: const FullType.nullable(String),
          );
    yield r'mixedCurrency';
    yield serializers.serialize(
      object.mixedCurrency,
      specifiedType: const FullType(bool),
    );
    yield r'collectionRate';
    yield object.collectionRate == null
        ? null
        : serializers.serialize(
            object.collectionRate,
            specifiedType: const FullType.nullable(String),
          );
    yield r'currencyTotals';
    yield serializers.serialize(
      object.currencyTotals,
      specifiedType: const FullType(BuiltList, [
        FullType(TermCurrencyTotalDto),
      ]),
    );
    yield r'invoices';
    yield serializers.serialize(
      object.invoices,
      specifiedType: const FullType(BuiltList, [
        FullType(TermInvoiceResponseDto),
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
    TermFinancialReportResponseDto object, {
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
    required TermFinancialReportResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'totalExpected':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.totalExpected = valueDes;
          break;
        case r'totalCollected':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.totalCollected = valueDes;
          break;
        case r'totalOutstanding':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.totalOutstanding = valueDes;
          break;
        case r'paidCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.paidCount = valueDes;
          break;
        case r'pendingCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.pendingCount = valueDes;
          break;
        case r'overdueCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.overdueCount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currency = valueDes;
          break;
        case r'mixedCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.mixedCurrency = valueDes;
          break;
        case r'collectionRate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.collectionRate = valueDes;
          break;
        case r'currencyTotals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TermCurrencyTotalDto),
                    ]),
                  )
                  as BuiltList<TermCurrencyTotalDto>;
          result.currencyTotals.replace(valueDes);
          break;
        case r'invoices':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TermInvoiceResponseDto),
                    ]),
                  )
                  as BuiltList<TermInvoiceResponseDto>;
          result.invoices.replace(valueDes);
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
  TermFinancialReportResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TermFinancialReportResponseDtoBuilder();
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
