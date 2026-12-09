//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/gpa_rule_current_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'gpa_rule_controller_current_rule200_response.g.dart';

/// GpaRuleControllerCurrentRule200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class GpaRuleControllerCurrentRule200Response
    implements
        Built<
          GpaRuleControllerCurrentRule200Response,
          GpaRuleControllerCurrentRule200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  GpaRuleCurrentResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  GpaRuleControllerCurrentRule200Response._();

  factory GpaRuleControllerCurrentRule200Response([
    void updates(GpaRuleControllerCurrentRule200ResponseBuilder b),
  ]) = _$GpaRuleControllerCurrentRule200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GpaRuleControllerCurrentRule200ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GpaRuleControllerCurrentRule200Response> get serializer =>
      _$GpaRuleControllerCurrentRule200ResponseSerializer();
}

class _$GpaRuleControllerCurrentRule200ResponseSerializer
    implements PrimitiveSerializer<GpaRuleControllerCurrentRule200Response> {
  @override
  final Iterable<Type> types = const [
    GpaRuleControllerCurrentRule200Response,
    _$GpaRuleControllerCurrentRule200Response,
  ];

  @override
  final String wireName = r'GpaRuleControllerCurrentRule200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GpaRuleControllerCurrentRule200Response object, {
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
      specifiedType: const FullType(GpaRuleCurrentResponseDto),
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
    GpaRuleControllerCurrentRule200Response object, {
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
    required GpaRuleControllerCurrentRule200ResponseBuilder result,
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
                    specifiedType: const FullType(GpaRuleCurrentResponseDto),
                  )
                  as GpaRuleCurrentResponseDto;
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
  GpaRuleControllerCurrentRule200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GpaRuleControllerCurrentRule200ResponseBuilder();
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
