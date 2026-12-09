//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/statement_currency_total_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_statement_summary_response_dto.g.dart';

/// StudentStatementSummaryResponseDto
///
/// Properties:
/// * [totalInvoiced] - Scalar only when exactly one currency; otherwise null (FR-033)
/// * [totalPaid]
/// * [totalOutstanding]
/// * [currencies]
/// * [byCurrency]
@BuiltValue()
abstract class StudentStatementSummaryResponseDto
    implements
        Built<
          StudentStatementSummaryResponseDto,
          StudentStatementSummaryResponseDtoBuilder
        > {
  /// Scalar only when exactly one currency; otherwise null (FR-033)
  @BuiltValueField(wireName: r'totalInvoiced')
  String? get totalInvoiced;

  @BuiltValueField(wireName: r'totalPaid')
  String? get totalPaid;

  @BuiltValueField(wireName: r'totalOutstanding')
  String? get totalOutstanding;

  @BuiltValueField(wireName: r'currencies')
  BuiltList<String> get currencies;

  @BuiltValueField(wireName: r'byCurrency')
  BuiltList<StatementCurrencyTotalResponseDto> get byCurrency;

  StudentStatementSummaryResponseDto._();

  factory StudentStatementSummaryResponseDto([
    void updates(StudentStatementSummaryResponseDtoBuilder b),
  ]) = _$StudentStatementSummaryResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentStatementSummaryResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentStatementSummaryResponseDto> get serializer =>
      _$StudentStatementSummaryResponseDtoSerializer();
}

class _$StudentStatementSummaryResponseDtoSerializer
    implements PrimitiveSerializer<StudentStatementSummaryResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentStatementSummaryResponseDto,
    _$StudentStatementSummaryResponseDto,
  ];

  @override
  final String wireName = r'StudentStatementSummaryResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentStatementSummaryResponseDto object, {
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
    yield r'totalOutstanding';
    yield object.totalOutstanding == null
        ? null
        : serializers.serialize(
            object.totalOutstanding,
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
    StudentStatementSummaryResponseDto object, {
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
    required StudentStatementSummaryResponseDtoBuilder result,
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
  StudentStatementSummaryResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentStatementSummaryResponseDtoBuilder();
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
