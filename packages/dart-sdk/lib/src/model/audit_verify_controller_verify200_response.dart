//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/audit_verification_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'audit_verify_controller_verify200_response.g.dart';

/// AuditVerifyControllerVerify200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AuditVerifyControllerVerify200Response
    implements
        Built<
          AuditVerifyControllerVerify200Response,
          AuditVerifyControllerVerify200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AuditVerificationView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AuditVerifyControllerVerify200Response._();

  factory AuditVerifyControllerVerify200Response([
    void updates(AuditVerifyControllerVerify200ResponseBuilder b),
  ]) = _$AuditVerifyControllerVerify200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuditVerifyControllerVerify200ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuditVerifyControllerVerify200Response> get serializer =>
      _$AuditVerifyControllerVerify200ResponseSerializer();
}

class _$AuditVerifyControllerVerify200ResponseSerializer
    implements PrimitiveSerializer<AuditVerifyControllerVerify200Response> {
  @override
  final Iterable<Type> types = const [
    AuditVerifyControllerVerify200Response,
    _$AuditVerifyControllerVerify200Response,
  ];

  @override
  final String wireName = r'AuditVerifyControllerVerify200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuditVerifyControllerVerify200Response object, {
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
      specifiedType: const FullType(AuditVerificationView),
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
    AuditVerifyControllerVerify200Response object, {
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
    required AuditVerifyControllerVerify200ResponseBuilder result,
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
                    specifiedType: const FullType(AuditVerificationView),
                  )
                  as AuditVerificationView;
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
  AuditVerifyControllerVerify200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuditVerifyControllerVerify200ResponseBuilder();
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
