//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'statement_invoice_summary_response_dto.g.dart';

/// StatementInvoiceSummaryResponseDto
///
/// Properties:
/// * [id]
/// * [invoiceNumber]
@BuiltValue()
abstract class StatementInvoiceSummaryResponseDto
    implements
        Built<
          StatementInvoiceSummaryResponseDto,
          StatementInvoiceSummaryResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'invoice_number')
  String get invoiceNumber;

  StatementInvoiceSummaryResponseDto._();

  factory StatementInvoiceSummaryResponseDto([
    void updates(StatementInvoiceSummaryResponseDtoBuilder b),
  ]) = _$StatementInvoiceSummaryResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StatementInvoiceSummaryResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StatementInvoiceSummaryResponseDto> get serializer =>
      _$StatementInvoiceSummaryResponseDtoSerializer();
}

class _$StatementInvoiceSummaryResponseDtoSerializer
    implements PrimitiveSerializer<StatementInvoiceSummaryResponseDto> {
  @override
  final Iterable<Type> types = const [
    StatementInvoiceSummaryResponseDto,
    _$StatementInvoiceSummaryResponseDto,
  ];

  @override
  final String wireName = r'StatementInvoiceSummaryResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StatementInvoiceSummaryResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'invoice_number';
    yield serializers.serialize(
      object.invoiceNumber,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StatementInvoiceSummaryResponseDto object, {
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
    required StatementInvoiceSummaryResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'invoice_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceNumber = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StatementInvoiceSummaryResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StatementInvoiceSummaryResponseDtoBuilder();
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
