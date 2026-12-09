//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/statement_currency_total_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_financial_summary_totals_response_dto.g.dart';

/// StudentFinancialSummaryTotalsResponseDto
///
/// Properties:
/// * [totalInvoiced]
/// * [totalPaid]
/// * [balance]
/// * [currencies]
/// * [byCurrency]
@BuiltValue()
abstract class StudentFinancialSummaryTotalsResponseDto
    implements
        Built<
          StudentFinancialSummaryTotalsResponseDto,
          StudentFinancialSummaryTotalsResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'totalInvoiced')
  String? get totalInvoiced;

  @BuiltValueField(wireName: r'totalPaid')
  String? get totalPaid;

  @BuiltValueField(wireName: r'balance')
  String? get balance;

  @BuiltValueField(wireName: r'currencies')
  BuiltList<String> get currencies;

  @BuiltValueField(wireName: r'byCurrency')
  BuiltList<StatementCurrencyTotalResponseDto> get byCurrency;

  StudentFinancialSummaryTotalsResponseDto._();

  factory StudentFinancialSummaryTotalsResponseDto([
    void updates(StudentFinancialSummaryTotalsResponseDtoBuilder b),
  ]) = _$StudentFinancialSummaryTotalsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentFinancialSummaryTotalsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentFinancialSummaryTotalsResponseDto> get serializer =>
      _$StudentFinancialSummaryTotalsResponseDtoSerializer();
}

class _$StudentFinancialSummaryTotalsResponseDtoSerializer
    implements PrimitiveSerializer<StudentFinancialSummaryTotalsResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentFinancialSummaryTotalsResponseDto,
    _$StudentFinancialSummaryTotalsResponseDto,
  ];

  @override
  final String wireName = r'StudentFinancialSummaryTotalsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentFinancialSummaryTotalsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'totalInvoiced';
    yield object.totalInvoiced == null
        ? null
        : serializers.serialize(
            object.totalInvoiced,
            specifiedType: const FullType.nullable(String),
          );
    yield r'totalPaid';
    yield object.totalPaid == null
        ? null
        : serializers.serialize(
            object.totalPaid,
            specifiedType: const FullType.nullable(String),
          );
    yield r'balance';
    yield object.balance == null
        ? null
        : serializers.serialize(
            object.balance,
            specifiedType: const FullType.nullable(String),
          );
    yield r'currencies';
    yield serializers.serialize(
      object.currencies,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'byCurrency';
    yield serializers.serialize(
      object.byCurrency,
      specifiedType: const FullType(BuiltList, [
        FullType(StatementCurrencyTotalResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentFinancialSummaryTotalsResponseDto object, {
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
    required StudentFinancialSummaryTotalsResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'totalInvoiced':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.totalInvoiced = valueDes;
          break;
        case r'totalPaid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.totalPaid = valueDes;
          break;
        case r'balance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.balance = valueDes;
          break;
        case r'currencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.currencies.replace(valueDes);
          break;
        case r'byCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StatementCurrencyTotalResponseDto),
                    ]),
                  )
                  as BuiltList<StatementCurrencyTotalResponseDto>;
          result.byCurrency.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentFinancialSummaryTotalsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentFinancialSummaryTotalsResponseDtoBuilder();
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
