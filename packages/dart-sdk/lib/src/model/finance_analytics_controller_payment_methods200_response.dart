//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/payment_method_analytics_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_analytics_controller_payment_methods200_response.g.dart';

/// FinanceAnalyticsControllerPaymentMethods200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class FinanceAnalyticsControllerPaymentMethods200Response
    implements
        Built<
          FinanceAnalyticsControllerPaymentMethods200Response,
          FinanceAnalyticsControllerPaymentMethods200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<PaymentMethodAnalyticsResponseDto> get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  FinanceAnalyticsControllerPaymentMethods200Response._();

  factory FinanceAnalyticsControllerPaymentMethods200Response([
    void updates(FinanceAnalyticsControllerPaymentMethods200ResponseBuilder b),
  ]) = _$FinanceAnalyticsControllerPaymentMethods200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    FinanceAnalyticsControllerPaymentMethods200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAnalyticsControllerPaymentMethods200Response>
  get serializer =>
      _$FinanceAnalyticsControllerPaymentMethods200ResponseSerializer();
}

class _$FinanceAnalyticsControllerPaymentMethods200ResponseSerializer
    implements
        PrimitiveSerializer<
          FinanceAnalyticsControllerPaymentMethods200Response
        > {
  @override
  final Iterable<Type> types = const [
    FinanceAnalyticsControllerPaymentMethods200Response,
    _$FinanceAnalyticsControllerPaymentMethods200Response,
  ];

  @override
  final String wireName =
      r'FinanceAnalyticsControllerPaymentMethods200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAnalyticsControllerPaymentMethods200Response object, {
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
      specifiedType: const FullType(BuiltList, [
        FullType(PaymentMethodAnalyticsResponseDto),
      ]),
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
    FinanceAnalyticsControllerPaymentMethods200Response object, {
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
    required FinanceAnalyticsControllerPaymentMethods200ResponseBuilder result,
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
                    specifiedType: const FullType(BuiltList, [
                      FullType(PaymentMethodAnalyticsResponseDto),
                    ]),
                  )
                  as BuiltList<PaymentMethodAnalyticsResponseDto>;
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
  FinanceAnalyticsControllerPaymentMethods200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAnalyticsControllerPaymentMethods200ResponseBuilder();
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
