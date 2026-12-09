//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/refund_page_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_refunds_controller_find_all_refunds200_response.g.dart';

/// FinanceRefundsControllerFindAllRefunds200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class FinanceRefundsControllerFindAllRefunds200Response
    implements
        Built<
          FinanceRefundsControllerFindAllRefunds200Response,
          FinanceRefundsControllerFindAllRefunds200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  RefundPageResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  FinanceRefundsControllerFindAllRefunds200Response._();

  factory FinanceRefundsControllerFindAllRefunds200Response([
    void updates(FinanceRefundsControllerFindAllRefunds200ResponseBuilder b),
  ]) = _$FinanceRefundsControllerFindAllRefunds200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    FinanceRefundsControllerFindAllRefunds200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceRefundsControllerFindAllRefunds200Response>
  get serializer =>
      _$FinanceRefundsControllerFindAllRefunds200ResponseSerializer();
}

class _$FinanceRefundsControllerFindAllRefunds200ResponseSerializer
    implements
        PrimitiveSerializer<FinanceRefundsControllerFindAllRefunds200Response> {
  @override
  final Iterable<Type> types = const [
    FinanceRefundsControllerFindAllRefunds200Response,
    _$FinanceRefundsControllerFindAllRefunds200Response,
  ];

  @override
  final String wireName = r'FinanceRefundsControllerFindAllRefunds200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceRefundsControllerFindAllRefunds200Response object, {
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
      specifiedType: const FullType(RefundPageResponseDto),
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
    FinanceRefundsControllerFindAllRefunds200Response object, {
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
    required FinanceRefundsControllerFindAllRefunds200ResponseBuilder result,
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
                    specifiedType: const FullType(RefundPageResponseDto),
                  )
                  as RefundPageResponseDto;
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
  FinanceRefundsControllerFindAllRefunds200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceRefundsControllerFindAllRefunds200ResponseBuilder();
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
