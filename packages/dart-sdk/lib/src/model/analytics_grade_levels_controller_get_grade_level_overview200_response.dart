//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/grade_level_overview_row_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'analytics_grade_levels_controller_get_grade_level_overview200_response.g.dart';

/// AnalyticsGradeLevelsControllerGetGradeLevelOverview200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AnalyticsGradeLevelsControllerGetGradeLevelOverview200Response
    implements
        Built<
          AnalyticsGradeLevelsControllerGetGradeLevelOverview200Response,
          AnalyticsGradeLevelsControllerGetGradeLevelOverview200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<GradeLevelOverviewRowDto> get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AnalyticsGradeLevelsControllerGetGradeLevelOverview200Response._();

  factory AnalyticsGradeLevelsControllerGetGradeLevelOverview200Response([
    void updates(
      AnalyticsGradeLevelsControllerGetGradeLevelOverview200ResponseBuilder b,
    ),
  ]) = _$AnalyticsGradeLevelsControllerGetGradeLevelOverview200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AnalyticsGradeLevelsControllerGetGradeLevelOverview200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    AnalyticsGradeLevelsControllerGetGradeLevelOverview200Response
  >
  get serializer =>
      _$AnalyticsGradeLevelsControllerGetGradeLevelOverview200ResponseSerializer();
}

class _$AnalyticsGradeLevelsControllerGetGradeLevelOverview200ResponseSerializer
    implements
        PrimitiveSerializer<
          AnalyticsGradeLevelsControllerGetGradeLevelOverview200Response
        > {
  @override
  final Iterable<Type> types = const [
    AnalyticsGradeLevelsControllerGetGradeLevelOverview200Response,
    _$AnalyticsGradeLevelsControllerGetGradeLevelOverview200Response,
  ];

  @override
  final String wireName =
      r'AnalyticsGradeLevelsControllerGetGradeLevelOverview200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AnalyticsGradeLevelsControllerGetGradeLevelOverview200Response object, {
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
        FullType(GradeLevelOverviewRowDto),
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
    AnalyticsGradeLevelsControllerGetGradeLevelOverview200Response object, {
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
    required AnalyticsGradeLevelsControllerGetGradeLevelOverview200ResponseBuilder
    result,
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
                      FullType(GradeLevelOverviewRowDto),
                    ]),
                  )
                  as BuiltList<GradeLevelOverviewRowDto>;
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
  AnalyticsGradeLevelsControllerGetGradeLevelOverview200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AnalyticsGradeLevelsControllerGetGradeLevelOverview200ResponseBuilder();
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
