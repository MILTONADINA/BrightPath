//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/payment_list_page_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_payments_controller_find_all_payments200_response.g.dart';

/// FinancePaymentsControllerFindAllPayments200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class FinancePaymentsControllerFindAllPayments200Response
    implements
        Built<
          FinancePaymentsControllerFindAllPayments200Response,
          FinancePaymentsControllerFindAllPayments200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  PaymentListPageResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  FinancePaymentsControllerFindAllPayments200Response._();

  factory FinancePaymentsControllerFindAllPayments200Response([
    void updates(FinancePaymentsControllerFindAllPayments200ResponseBuilder b),
  ]) = _$FinancePaymentsControllerFindAllPayments200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    FinancePaymentsControllerFindAllPayments200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinancePaymentsControllerFindAllPayments200Response>
  get serializer =>
      _$FinancePaymentsControllerFindAllPayments200ResponseSerializer();
}

class _$FinancePaymentsControllerFindAllPayments200ResponseSerializer
    implements
        PrimitiveSerializer<
          FinancePaymentsControllerFindAllPayments200Response
        > {
  @override
  final Iterable<Type> types = const [
    FinancePaymentsControllerFindAllPayments200Response,
    _$FinancePaymentsControllerFindAllPayments200Response,
  ];

  @override
  final String wireName =
      r'FinancePaymentsControllerFindAllPayments200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinancePaymentsControllerFindAllPayments200Response object, {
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
      specifiedType: const FullType(PaymentListPageResponseDto),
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
    FinancePaymentsControllerFindAllPayments200Response object, {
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
    required FinancePaymentsControllerFindAllPayments200ResponseBuilder result,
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
                    specifiedType: const FullType(PaymentListPageResponseDto),
                  )
                  as PaymentListPageResponseDto;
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
  FinancePaymentsControllerFindAllPayments200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinancePaymentsControllerFindAllPayments200ResponseBuilder();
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
