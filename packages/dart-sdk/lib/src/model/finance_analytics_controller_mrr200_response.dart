//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/mrr_analytics_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_analytics_controller_mrr200_response.g.dart';

/// FinanceAnalyticsControllerMrr200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class FinanceAnalyticsControllerMrr200Response
    implements
        Built<
          FinanceAnalyticsControllerMrr200Response,
          FinanceAnalyticsControllerMrr200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  MrrAnalyticsResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  FinanceAnalyticsControllerMrr200Response._();

  factory FinanceAnalyticsControllerMrr200Response([
    void updates(FinanceAnalyticsControllerMrr200ResponseBuilder b),
  ]) = _$FinanceAnalyticsControllerMrr200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAnalyticsControllerMrr200ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAnalyticsControllerMrr200Response> get serializer =>
      _$FinanceAnalyticsControllerMrr200ResponseSerializer();
}

class _$FinanceAnalyticsControllerMrr200ResponseSerializer
    implements PrimitiveSerializer<FinanceAnalyticsControllerMrr200Response> {
  @override
  final Iterable<Type> types = const [
    FinanceAnalyticsControllerMrr200Response,
    _$FinanceAnalyticsControllerMrr200Response,
  ];

  @override
  final String wireName = r'FinanceAnalyticsControllerMrr200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAnalyticsControllerMrr200Response object, {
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
      specifiedType: const FullType(MrrAnalyticsResponseDto),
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
    FinanceAnalyticsControllerMrr200Response object, {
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
    required FinanceAnalyticsControllerMrr200ResponseBuilder result,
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
                    specifiedType: const FullType(MrrAnalyticsResponseDto),
                  )
                  as MrrAnalyticsResponseDto;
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
  FinanceAnalyticsControllerMrr200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAnalyticsControllerMrr200ResponseBuilder();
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
