//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/saas_lifecycle_collection_intents_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_operator_queue_controller_collection_intents200_response.g.dart';

/// SaasOperatorQueueControllerCollectionIntents200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class SaasOperatorQueueControllerCollectionIntents200Response
    implements
        Built<
          SaasOperatorQueueControllerCollectionIntents200Response,
          SaasOperatorQueueControllerCollectionIntents200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  SaasLifecycleCollectionIntentsPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  SaasOperatorQueueControllerCollectionIntents200Response._();

  factory SaasOperatorQueueControllerCollectionIntents200Response([
    void updates(
      SaasOperatorQueueControllerCollectionIntents200ResponseBuilder b,
    ),
  ]) = _$SaasOperatorQueueControllerCollectionIntents200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    SaasOperatorQueueControllerCollectionIntents200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasOperatorQueueControllerCollectionIntents200Response>
  get serializer =>
      _$SaasOperatorQueueControllerCollectionIntents200ResponseSerializer();
}

class _$SaasOperatorQueueControllerCollectionIntents200ResponseSerializer
    implements
        PrimitiveSerializer<
          SaasOperatorQueueControllerCollectionIntents200Response
        > {
  @override
  final Iterable<Type> types = const [
    SaasOperatorQueueControllerCollectionIntents200Response,
    _$SaasOperatorQueueControllerCollectionIntents200Response,
  ];

  @override
  final String wireName =
      r'SaasOperatorQueueControllerCollectionIntents200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasOperatorQueueControllerCollectionIntents200Response object, {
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
      specifiedType: const FullType(SaasLifecycleCollectionIntentsPageDto),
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
    SaasOperatorQueueControllerCollectionIntents200Response object, {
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
    required SaasOperatorQueueControllerCollectionIntents200ResponseBuilder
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
                      SaasLifecycleCollectionIntentsPageDto,
                    ),
                  )
                  as SaasLifecycleCollectionIntentsPageDto;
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
  SaasOperatorQueueControllerCollectionIntents200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        SaasOperatorQueueControllerCollectionIntents200ResponseBuilder();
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
