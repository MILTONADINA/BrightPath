//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/analytics_insights_refresh_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'analytics_controller_refresh_insights201_response.g.dart';

/// AnalyticsControllerRefreshInsights201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AnalyticsControllerRefreshInsights201Response
    implements
        Built<
          AnalyticsControllerRefreshInsights201Response,
          AnalyticsControllerRefreshInsights201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AnalyticsInsightsRefreshResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AnalyticsControllerRefreshInsights201Response._();

  factory AnalyticsControllerRefreshInsights201Response([
    void updates(AnalyticsControllerRefreshInsights201ResponseBuilder b),
  ]) = _$AnalyticsControllerRefreshInsights201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AnalyticsControllerRefreshInsights201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AnalyticsControllerRefreshInsights201Response>
  get serializer => _$AnalyticsControllerRefreshInsights201ResponseSerializer();
}

class _$AnalyticsControllerRefreshInsights201ResponseSerializer
    implements
        PrimitiveSerializer<AnalyticsControllerRefreshInsights201Response> {
  @override
  final Iterable<Type> types = const [
    AnalyticsControllerRefreshInsights201Response,
    _$AnalyticsControllerRefreshInsights201Response,
  ];

  @override
  final String wireName = r'AnalyticsControllerRefreshInsights201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AnalyticsControllerRefreshInsights201Response object, {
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
      specifiedType: const FullType(AnalyticsInsightsRefreshResponseDto),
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
    AnalyticsControllerRefreshInsights201Response object, {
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
    required AnalyticsControllerRefreshInsights201ResponseBuilder result,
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
                      AnalyticsInsightsRefreshResponseDto,
                    ),
                  )
                  as AnalyticsInsightsRefreshResponseDto;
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
  AnalyticsControllerRefreshInsights201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AnalyticsControllerRefreshInsights201ResponseBuilder();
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
