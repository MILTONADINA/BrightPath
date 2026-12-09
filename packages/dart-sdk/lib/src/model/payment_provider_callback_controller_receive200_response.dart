//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/finance_collection_provider_callback_ack_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_provider_callback_controller_receive200_response.g.dart';

/// PaymentProviderCallbackControllerReceive200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class PaymentProviderCallbackControllerReceive200Response
    implements
        Built<
          PaymentProviderCallbackControllerReceive200Response,
          PaymentProviderCallbackControllerReceive200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  FinanceCollectionProviderCallbackAckDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  PaymentProviderCallbackControllerReceive200Response._();

  factory PaymentProviderCallbackControllerReceive200Response([
    void updates(PaymentProviderCallbackControllerReceive200ResponseBuilder b),
  ]) = _$PaymentProviderCallbackControllerReceive200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    PaymentProviderCallbackControllerReceive200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentProviderCallbackControllerReceive200Response>
  get serializer =>
      _$PaymentProviderCallbackControllerReceive200ResponseSerializer();
}

class _$PaymentProviderCallbackControllerReceive200ResponseSerializer
    implements
        PrimitiveSerializer<
          PaymentProviderCallbackControllerReceive200Response
        > {
  @override
  final Iterable<Type> types = const [
    PaymentProviderCallbackControllerReceive200Response,
    _$PaymentProviderCallbackControllerReceive200Response,
  ];

  @override
  final String wireName =
      r'PaymentProviderCallbackControllerReceive200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentProviderCallbackControllerReceive200Response object, {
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
      specifiedType: const FullType(FinanceCollectionProviderCallbackAckDto),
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
    PaymentProviderCallbackControllerReceive200Response object, {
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
    required PaymentProviderCallbackControllerReceive200ResponseBuilder result,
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
                      FinanceCollectionProviderCallbackAckDto,
                    ),
                  )
                  as FinanceCollectionProviderCallbackAckDto;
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
  PaymentProviderCallbackControllerReceive200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentProviderCallbackControllerReceive200ResponseBuilder();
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
