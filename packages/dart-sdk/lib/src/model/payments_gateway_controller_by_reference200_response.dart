//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/payment_by_reference_response_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payments_gateway_controller_by_reference200_response.g.dart';

/// PaymentsGatewayControllerByReference200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class PaymentsGatewayControllerByReference200Response
    implements
        Built<
          PaymentsGatewayControllerByReference200Response,
          PaymentsGatewayControllerByReference200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  PaymentByReferenceResponseDto? get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  PaymentsGatewayControllerByReference200Response._();

  factory PaymentsGatewayControllerByReference200Response([
    void updates(PaymentsGatewayControllerByReference200ResponseBuilder b),
  ]) = _$PaymentsGatewayControllerByReference200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    PaymentsGatewayControllerByReference200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentsGatewayControllerByReference200Response>
  get serializer =>
      _$PaymentsGatewayControllerByReference200ResponseSerializer();
}

class _$PaymentsGatewayControllerByReference200ResponseSerializer
    implements
        PrimitiveSerializer<PaymentsGatewayControllerByReference200Response> {
  @override
  final Iterable<Type> types = const [
    PaymentsGatewayControllerByReference200Response,
    _$PaymentsGatewayControllerByReference200Response,
  ];

  @override
  final String wireName = r'PaymentsGatewayControllerByReference200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentsGatewayControllerByReference200Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield object.data == null
        ? null
        : serializers.serialize(
            object.data,
            specifiedType: const FullType.nullable(
              PaymentByReferenceResponseDto,
            ),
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
    PaymentsGatewayControllerByReference200Response object, {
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
    required PaymentsGatewayControllerByReference200ResponseBuilder result,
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
                    specifiedType: const FullType.nullable(
                      PaymentByReferenceResponseDto,
                    ),
                  )
                  as PaymentByReferenceResponseDto?;
          if (valueDes == null) continue;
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
  PaymentsGatewayControllerByReference200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentsGatewayControllerByReference200ResponseBuilder();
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
