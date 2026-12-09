//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/saas_lifecycle_reactivation_result_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_standing_platform_controller_reactivate201_response.g.dart';

/// SaasStandingPlatformControllerReactivate201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class SaasStandingPlatformControllerReactivate201Response
    implements
        Built<
          SaasStandingPlatformControllerReactivate201Response,
          SaasStandingPlatformControllerReactivate201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  SaasLifecycleReactivationResultDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  SaasStandingPlatformControllerReactivate201Response._();

  factory SaasStandingPlatformControllerReactivate201Response([
    void updates(SaasStandingPlatformControllerReactivate201ResponseBuilder b),
  ]) = _$SaasStandingPlatformControllerReactivate201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    SaasStandingPlatformControllerReactivate201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasStandingPlatformControllerReactivate201Response>
  get serializer =>
      _$SaasStandingPlatformControllerReactivate201ResponseSerializer();
}

class _$SaasStandingPlatformControllerReactivate201ResponseSerializer
    implements
        PrimitiveSerializer<
          SaasStandingPlatformControllerReactivate201Response
        > {
  @override
  final Iterable<Type> types = const [
    SaasStandingPlatformControllerReactivate201Response,
    _$SaasStandingPlatformControllerReactivate201Response,
  ];

  @override
  final String wireName =
      r'SaasStandingPlatformControllerReactivate201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasStandingPlatformControllerReactivate201Response object, {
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
      specifiedType: const FullType(SaasLifecycleReactivationResultDto),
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
    SaasStandingPlatformControllerReactivate201Response object, {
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
    required SaasStandingPlatformControllerReactivate201ResponseBuilder result,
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
                      SaasLifecycleReactivationResultDto,
                    ),
                  )
                  as SaasLifecycleReactivationResultDto;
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
  SaasStandingPlatformControllerReactivate201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasStandingPlatformControllerReactivate201ResponseBuilder();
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
