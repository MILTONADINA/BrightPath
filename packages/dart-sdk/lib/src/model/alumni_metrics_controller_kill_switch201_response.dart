//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/alumni_outcomes_metric_kill_switch_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_metrics_controller_kill_switch201_response.g.dart';

/// AlumniMetricsControllerKillSwitch201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AlumniMetricsControllerKillSwitch201Response
    implements
        Built<
          AlumniMetricsControllerKillSwitch201Response,
          AlumniMetricsControllerKillSwitch201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AlumniOutcomesMetricKillSwitchDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AlumniMetricsControllerKillSwitch201Response._();

  factory AlumniMetricsControllerKillSwitch201Response([
    void updates(AlumniMetricsControllerKillSwitch201ResponseBuilder b),
  ]) = _$AlumniMetricsControllerKillSwitch201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniMetricsControllerKillSwitch201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMetricsControllerKillSwitch201Response>
  get serializer => _$AlumniMetricsControllerKillSwitch201ResponseSerializer();
}

class _$AlumniMetricsControllerKillSwitch201ResponseSerializer
    implements
        PrimitiveSerializer<AlumniMetricsControllerKillSwitch201Response> {
  @override
  final Iterable<Type> types = const [
    AlumniMetricsControllerKillSwitch201Response,
    _$AlumniMetricsControllerKillSwitch201Response,
  ];

  @override
  final String wireName = r'AlumniMetricsControllerKillSwitch201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMetricsControllerKillSwitch201Response object, {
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
      specifiedType: const FullType(AlumniOutcomesMetricKillSwitchDto),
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
    AlumniMetricsControllerKillSwitch201Response object, {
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
    required AlumniMetricsControllerKillSwitch201ResponseBuilder result,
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
                      AlumniOutcomesMetricKillSwitchDto,
                    ),
                  )
                  as AlumniOutcomesMetricKillSwitchDto;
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
  AlumniMetricsControllerKillSwitch201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMetricsControllerKillSwitch201ResponseBuilder();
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
