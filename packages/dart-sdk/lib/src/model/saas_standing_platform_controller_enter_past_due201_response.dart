//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/saas_lifecycle_past_due_result_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_standing_platform_controller_enter_past_due201_response.g.dart';

/// SaasStandingPlatformControllerEnterPastDue201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class SaasStandingPlatformControllerEnterPastDue201Response
    implements
        Built<
          SaasStandingPlatformControllerEnterPastDue201Response,
          SaasStandingPlatformControllerEnterPastDue201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  SaasLifecyclePastDueResultDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  SaasStandingPlatformControllerEnterPastDue201Response._();

  factory SaasStandingPlatformControllerEnterPastDue201Response([
    void updates(
      SaasStandingPlatformControllerEnterPastDue201ResponseBuilder b,
    ),
  ]) = _$SaasStandingPlatformControllerEnterPastDue201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    SaasStandingPlatformControllerEnterPastDue201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasStandingPlatformControllerEnterPastDue201Response>
  get serializer =>
      _$SaasStandingPlatformControllerEnterPastDue201ResponseSerializer();
}

class _$SaasStandingPlatformControllerEnterPastDue201ResponseSerializer
    implements
        PrimitiveSerializer<
          SaasStandingPlatformControllerEnterPastDue201Response
        > {
  @override
  final Iterable<Type> types = const [
    SaasStandingPlatformControllerEnterPastDue201Response,
    _$SaasStandingPlatformControllerEnterPastDue201Response,
  ];

  @override
  final String wireName =
      r'SaasStandingPlatformControllerEnterPastDue201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasStandingPlatformControllerEnterPastDue201Response object, {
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
      specifiedType: const FullType(SaasLifecyclePastDueResultDto),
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
    SaasStandingPlatformControllerEnterPastDue201Response object, {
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
    required SaasStandingPlatformControllerEnterPastDue201ResponseBuilder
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
                      SaasLifecyclePastDueResultDto,
                    ),
                  )
                  as SaasLifecyclePastDueResultDto;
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
  SaasStandingPlatformControllerEnterPastDue201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        SaasStandingPlatformControllerEnterPastDue201ResponseBuilder();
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
