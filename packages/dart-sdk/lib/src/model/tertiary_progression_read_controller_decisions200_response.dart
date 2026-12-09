//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/tertiary_progression_decision_page_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_progression_read_controller_decisions200_response.g.dart';

/// TertiaryProgressionReadControllerDecisions200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TertiaryProgressionReadControllerDecisions200Response
    implements
        Built<
          TertiaryProgressionReadControllerDecisions200Response,
          TertiaryProgressionReadControllerDecisions200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TertiaryProgressionDecisionPageView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TertiaryProgressionReadControllerDecisions200Response._();

  factory TertiaryProgressionReadControllerDecisions200Response([
    void updates(
      TertiaryProgressionReadControllerDecisions200ResponseBuilder b,
    ),
  ]) = _$TertiaryProgressionReadControllerDecisions200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TertiaryProgressionReadControllerDecisions200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryProgressionReadControllerDecisions200Response>
  get serializer =>
      _$TertiaryProgressionReadControllerDecisions200ResponseSerializer();
}

class _$TertiaryProgressionReadControllerDecisions200ResponseSerializer
    implements
        PrimitiveSerializer<
          TertiaryProgressionReadControllerDecisions200Response
        > {
  @override
  final Iterable<Type> types = const [
    TertiaryProgressionReadControllerDecisions200Response,
    _$TertiaryProgressionReadControllerDecisions200Response,
  ];

  @override
  final String wireName =
      r'TertiaryProgressionReadControllerDecisions200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryProgressionReadControllerDecisions200Response object, {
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
      specifiedType: const FullType(TertiaryProgressionDecisionPageView),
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
    TertiaryProgressionReadControllerDecisions200Response object, {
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
    required TertiaryProgressionReadControllerDecisions200ResponseBuilder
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
                    specifiedType: const FullType(
                      TertiaryProgressionDecisionPageView,
                    ),
                  )
                  as TertiaryProgressionDecisionPageView;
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
  TertiaryProgressionReadControllerDecisions200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TertiaryProgressionReadControllerDecisions200ResponseBuilder();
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
