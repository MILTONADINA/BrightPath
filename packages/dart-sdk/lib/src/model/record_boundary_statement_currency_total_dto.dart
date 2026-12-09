//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_statement_currency_total_dto.g.dart';

/// RecordBoundaryStatementCurrencyTotalDto
///
/// Properties:
/// * [currency]
/// * [totalInvoiced]
/// * [totalPaid]
/// * [totalOutstanding]
@BuiltValue()
abstract class RecordBoundaryStatementCurrencyTotalDto
    implements
        Built<
          RecordBoundaryStatementCurrencyTotalDto,
          RecordBoundaryStatementCurrencyTotalDtoBuilder
        > {
  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'totalInvoiced')
  String get totalInvoiced;

  @BuiltValueField(wireName: r'totalPaid')
  String get totalPaid;

  @BuiltValueField(wireName: r'totalOutstanding')
  String get totalOutstanding;

  RecordBoundaryStatementCurrencyTotalDto._();

  factory RecordBoundaryStatementCurrencyTotalDto([
    void updates(RecordBoundaryStatementCurrencyTotalDtoBuilder b),
  ]) = _$RecordBoundaryStatementCurrencyTotalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryStatementCurrencyTotalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryStatementCurrencyTotalDto> get serializer =>
      _$RecordBoundaryStatementCurrencyTotalDtoSerializer();
}

class _$RecordBoundaryStatementCurrencyTotalDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryStatementCurrencyTotalDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryStatementCurrencyTotalDto,
    _$RecordBoundaryStatementCurrencyTotalDto,
  ];

  @override
  final String wireName = r'RecordBoundaryStatementCurrencyTotalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryStatementCurrencyTotalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'totalInvoiced';
    yield serializers.serialize(
      object.totalInvoiced,
      specifiedType: const FullType(String),
    );
    yield r'totalPaid';
    yield serializers.serialize(
      object.totalPaid,
      specifiedType: const FullType(String),
    );
    yield r'totalOutstanding';
    yield serializers.serialize(
      object.totalOutstanding,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryStatementCurrencyTotalDto object, {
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
    required RecordBoundaryStatementCurrencyTotalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'totalInvoiced':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalInvoiced = valueDes;
          break;
        case r'totalPaid':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalPaid = valueDes;
          break;
        case r'totalOutstanding':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalOutstanding = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryStatementCurrencyTotalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryStatementCurrencyTotalDtoBuilder();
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
