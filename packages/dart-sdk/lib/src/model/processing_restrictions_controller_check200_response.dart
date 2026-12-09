//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/privacy_restriction_check_result_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'processing_restrictions_controller_check200_response.g.dart';

/// ProcessingRestrictionsControllerCheck200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ProcessingRestrictionsControllerCheck200Response
    implements
        Built<
          ProcessingRestrictionsControllerCheck200Response,
          ProcessingRestrictionsControllerCheck200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  PrivacyRestrictionCheckResultDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ProcessingRestrictionsControllerCheck200Response._();

  factory ProcessingRestrictionsControllerCheck200Response([
    void updates(ProcessingRestrictionsControllerCheck200ResponseBuilder b),
  ]) = _$ProcessingRestrictionsControllerCheck200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ProcessingRestrictionsControllerCheck200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ProcessingRestrictionsControllerCheck200Response>
  get serializer =>
      _$ProcessingRestrictionsControllerCheck200ResponseSerializer();
}

class _$ProcessingRestrictionsControllerCheck200ResponseSerializer
    implements
        PrimitiveSerializer<ProcessingRestrictionsControllerCheck200Response> {
  @override
  final Iterable<Type> types = const [
    ProcessingRestrictionsControllerCheck200Response,
    _$ProcessingRestrictionsControllerCheck200Response,
  ];

  @override
  final String wireName = r'ProcessingRestrictionsControllerCheck200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ProcessingRestrictionsControllerCheck200Response object, {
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
      specifiedType: const FullType(PrivacyRestrictionCheckResultDto),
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
    ProcessingRestrictionsControllerCheck200Response object, {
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
    required ProcessingRestrictionsControllerCheck200ResponseBuilder result,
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
                      PrivacyRestrictionCheckResultDto,
                    ),
                  )
                  as PrivacyRestrictionCheckResultDto;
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
  ProcessingRestrictionsControllerCheck200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ProcessingRestrictionsControllerCheck200ResponseBuilder();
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
