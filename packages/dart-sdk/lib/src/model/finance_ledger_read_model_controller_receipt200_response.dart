//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/finance_ledger_receipt_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_ledger_read_model_controller_receipt200_response.g.dart';

/// FinanceLedgerReadModelControllerReceipt200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class FinanceLedgerReadModelControllerReceipt200Response
    implements
        Built<
          FinanceLedgerReadModelControllerReceipt200Response,
          FinanceLedgerReadModelControllerReceipt200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  FinanceLedgerReceiptDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  FinanceLedgerReadModelControllerReceipt200Response._();

  factory FinanceLedgerReadModelControllerReceipt200Response([
    void updates(FinanceLedgerReadModelControllerReceipt200ResponseBuilder b),
  ]) = _$FinanceLedgerReadModelControllerReceipt200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    FinanceLedgerReadModelControllerReceipt200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceLedgerReadModelControllerReceipt200Response>
  get serializer =>
      _$FinanceLedgerReadModelControllerReceipt200ResponseSerializer();
}

class _$FinanceLedgerReadModelControllerReceipt200ResponseSerializer
    implements
        PrimitiveSerializer<
          FinanceLedgerReadModelControllerReceipt200Response
        > {
  @override
  final Iterable<Type> types = const [
    FinanceLedgerReadModelControllerReceipt200Response,
    _$FinanceLedgerReadModelControllerReceipt200Response,
  ];

  @override
  final String wireName = r'FinanceLedgerReadModelControllerReceipt200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceLedgerReadModelControllerReceipt200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(FinanceLedgerReceiptDto),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceLedgerReadModelControllerReceipt200Response object, {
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
    required FinanceLedgerReadModelControllerReceipt200ResponseBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinanceLedgerReceiptDto),
                  )
                  as FinanceLedgerReceiptDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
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
  FinanceLedgerReadModelControllerReceipt200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceLedgerReadModelControllerReceipt200ResponseBuilder();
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
