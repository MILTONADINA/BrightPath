//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/saas_lifecycle_reactivation_eligibility_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_operator_queue_controller_reactivation_eligibility200_response.g.dart';

/// SaasOperatorQueueControllerReactivationEligibility200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class SaasOperatorQueueControllerReactivationEligibility200Response
    implements
        Built<
          SaasOperatorQueueControllerReactivationEligibility200Response,
          SaasOperatorQueueControllerReactivationEligibility200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  SaasLifecycleReactivationEligibilityDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  SaasOperatorQueueControllerReactivationEligibility200Response._();

  factory SaasOperatorQueueControllerReactivationEligibility200Response([
    void updates(
      SaasOperatorQueueControllerReactivationEligibility200ResponseBuilder b,
    ),
  ]) = _$SaasOperatorQueueControllerReactivationEligibility200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    SaasOperatorQueueControllerReactivationEligibility200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    SaasOperatorQueueControllerReactivationEligibility200Response
  >
  get serializer =>
      _$SaasOperatorQueueControllerReactivationEligibility200ResponseSerializer();
}

class _$SaasOperatorQueueControllerReactivationEligibility200ResponseSerializer
    implements
        PrimitiveSerializer<
          SaasOperatorQueueControllerReactivationEligibility200Response
        > {
  @override
  final Iterable<Type> types = const [
    SaasOperatorQueueControllerReactivationEligibility200Response,
    _$SaasOperatorQueueControllerReactivationEligibility200Response,
  ];

  @override
  final String wireName =
      r'SaasOperatorQueueControllerReactivationEligibility200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasOperatorQueueControllerReactivationEligibility200Response object, {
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
      specifiedType: const FullType(SaasLifecycleReactivationEligibilityDto),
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
    SaasOperatorQueueControllerReactivationEligibility200Response object, {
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
    required SaasOperatorQueueControllerReactivationEligibility200ResponseBuilder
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
                      SaasLifecycleReactivationEligibilityDto,
                    ),
                  )
                  as SaasLifecycleReactivationEligibilityDto;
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
  SaasOperatorQueueControllerReactivationEligibility200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        SaasOperatorQueueControllerReactivationEligibility200ResponseBuilder();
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
