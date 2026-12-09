//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/subscription_invoice_cursor_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_subscriptions_controller_invoices200_response.g.dart';

/// FinanceSubscriptionsControllerInvoices200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class FinanceSubscriptionsControllerInvoices200Response
    implements
        Built<
          FinanceSubscriptionsControllerInvoices200Response,
          FinanceSubscriptionsControllerInvoices200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  SubscriptionInvoiceCursorPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  FinanceSubscriptionsControllerInvoices200Response._();

  factory FinanceSubscriptionsControllerInvoices200Response([
    void updates(FinanceSubscriptionsControllerInvoices200ResponseBuilder b),
  ]) = _$FinanceSubscriptionsControllerInvoices200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    FinanceSubscriptionsControllerInvoices200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceSubscriptionsControllerInvoices200Response>
  get serializer =>
      _$FinanceSubscriptionsControllerInvoices200ResponseSerializer();
}

class _$FinanceSubscriptionsControllerInvoices200ResponseSerializer
    implements
        PrimitiveSerializer<FinanceSubscriptionsControllerInvoices200Response> {
  @override
  final Iterable<Type> types = const [
    FinanceSubscriptionsControllerInvoices200Response,
    _$FinanceSubscriptionsControllerInvoices200Response,
  ];

  @override
  final String wireName = r'FinanceSubscriptionsControllerInvoices200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceSubscriptionsControllerInvoices200Response object, {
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
      specifiedType: const FullType(SubscriptionInvoiceCursorPageDto),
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
    FinanceSubscriptionsControllerInvoices200Response object, {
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
    required FinanceSubscriptionsControllerInvoices200ResponseBuilder result,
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
                    specifiedType: const FullType(
                      SubscriptionInvoiceCursorPageDto,
                    ),
                  )
                  as SubscriptionInvoiceCursorPageDto;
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
  FinanceSubscriptionsControllerInvoices200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceSubscriptionsControllerInvoices200ResponseBuilder();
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
