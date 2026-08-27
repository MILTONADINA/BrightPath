//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/owner_network_metrics_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'owner_controller_get_aggregated_metrics200_response.g.dart';

/// OwnerControllerGetAggregatedMetrics200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class OwnerControllerGetAggregatedMetrics200Response
    implements
        Built<
          OwnerControllerGetAggregatedMetrics200Response,
          OwnerControllerGetAggregatedMetrics200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  OwnerNetworkMetricsResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  OwnerControllerGetAggregatedMetrics200Response._();

  factory OwnerControllerGetAggregatedMetrics200Response([
    void updates(OwnerControllerGetAggregatedMetrics200ResponseBuilder b),
  ]) = _$OwnerControllerGetAggregatedMetrics200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    OwnerControllerGetAggregatedMetrics200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OwnerControllerGetAggregatedMetrics200Response>
  get serializer =>
      _$OwnerControllerGetAggregatedMetrics200ResponseSerializer();
}

class _$OwnerControllerGetAggregatedMetrics200ResponseSerializer
    implements
        PrimitiveSerializer<OwnerControllerGetAggregatedMetrics200Response> {
  @override
  final Iterable<Type> types = const [
    OwnerControllerGetAggregatedMetrics200Response,
    _$OwnerControllerGetAggregatedMetrics200Response,
  ];

  @override
  final String wireName = r'OwnerControllerGetAggregatedMetrics200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OwnerControllerGetAggregatedMetrics200Response object, {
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
      specifiedType: const FullType(OwnerNetworkMetricsResponseDto),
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
    OwnerControllerGetAggregatedMetrics200Response object, {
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
    required OwnerControllerGetAggregatedMetrics200ResponseBuilder result,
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
                      OwnerNetworkMetricsResponseDto,
                    ),
                  )
                  as OwnerNetworkMetricsResponseDto;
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
  OwnerControllerGetAggregatedMetrics200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OwnerControllerGetAggregatedMetrics200ResponseBuilder();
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
