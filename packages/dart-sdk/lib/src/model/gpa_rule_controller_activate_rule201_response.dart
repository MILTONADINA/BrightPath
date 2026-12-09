//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/gpa_rule_version_row_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'gpa_rule_controller_activate_rule201_response.g.dart';

/// GpaRuleControllerActivateRule201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class GpaRuleControllerActivateRule201Response
    implements
        Built<
          GpaRuleControllerActivateRule201Response,
          GpaRuleControllerActivateRule201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  GpaRuleVersionRowResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  GpaRuleControllerActivateRule201Response._();

  factory GpaRuleControllerActivateRule201Response([
    void updates(GpaRuleControllerActivateRule201ResponseBuilder b),
  ]) = _$GpaRuleControllerActivateRule201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GpaRuleControllerActivateRule201ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GpaRuleControllerActivateRule201Response> get serializer =>
      _$GpaRuleControllerActivateRule201ResponseSerializer();
}

class _$GpaRuleControllerActivateRule201ResponseSerializer
    implements PrimitiveSerializer<GpaRuleControllerActivateRule201Response> {
  @override
  final Iterable<Type> types = const [
    GpaRuleControllerActivateRule201Response,
    _$GpaRuleControllerActivateRule201Response,
  ];

  @override
  final String wireName = r'GpaRuleControllerActivateRule201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GpaRuleControllerActivateRule201Response object, {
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
      specifiedType: const FullType(GpaRuleVersionRowResponseDto),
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
    GpaRuleControllerActivateRule201Response object, {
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
    required GpaRuleControllerActivateRule201ResponseBuilder result,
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
                    specifiedType: const FullType(GpaRuleVersionRowResponseDto),
                  )
                  as GpaRuleVersionRowResponseDto;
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
  GpaRuleControllerActivateRule201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GpaRuleControllerActivateRule201ResponseBuilder();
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
