//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/recognition_definition_created_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recognition_definitions_controller_create_definition201_response.g.dart';

/// RecognitionDefinitionsControllerCreateDefinition201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class RecognitionDefinitionsControllerCreateDefinition201Response
    implements
        Built<
          RecognitionDefinitionsControllerCreateDefinition201Response,
          RecognitionDefinitionsControllerCreateDefinition201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  RecognitionDefinitionCreatedView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  RecognitionDefinitionsControllerCreateDefinition201Response._();

  factory RecognitionDefinitionsControllerCreateDefinition201Response([
    void updates(
      RecognitionDefinitionsControllerCreateDefinition201ResponseBuilder b,
    ),
  ]) = _$RecognitionDefinitionsControllerCreateDefinition201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RecognitionDefinitionsControllerCreateDefinition201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecognitionDefinitionsControllerCreateDefinition201Response>
  get serializer =>
      _$RecognitionDefinitionsControllerCreateDefinition201ResponseSerializer();
}

class _$RecognitionDefinitionsControllerCreateDefinition201ResponseSerializer
    implements
        PrimitiveSerializer<
          RecognitionDefinitionsControllerCreateDefinition201Response
        > {
  @override
  final Iterable<Type> types = const [
    RecognitionDefinitionsControllerCreateDefinition201Response,
    _$RecognitionDefinitionsControllerCreateDefinition201Response,
  ];

  @override
  final String wireName =
      r'RecognitionDefinitionsControllerCreateDefinition201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecognitionDefinitionsControllerCreateDefinition201Response object, {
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
      specifiedType: const FullType(RecognitionDefinitionCreatedView),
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
    RecognitionDefinitionsControllerCreateDefinition201Response object, {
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
    required RecognitionDefinitionsControllerCreateDefinition201ResponseBuilder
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
                      RecognitionDefinitionCreatedView,
                    ),
                  )
                  as RecognitionDefinitionCreatedView;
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
  RecognitionDefinitionsControllerCreateDefinition201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        RecognitionDefinitionsControllerCreateDefinition201ResponseBuilder();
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
