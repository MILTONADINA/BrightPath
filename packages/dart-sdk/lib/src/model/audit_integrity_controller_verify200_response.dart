//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/durable_process_audit_integrity_result_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'audit_integrity_controller_verify200_response.g.dart';

/// AuditIntegrityControllerVerify200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AuditIntegrityControllerVerify200Response
    implements
        Built<
          AuditIntegrityControllerVerify200Response,
          AuditIntegrityControllerVerify200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  DurableProcessAuditIntegrityResultDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AuditIntegrityControllerVerify200Response._();

  factory AuditIntegrityControllerVerify200Response([
    void updates(AuditIntegrityControllerVerify200ResponseBuilder b),
  ]) = _$AuditIntegrityControllerVerify200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AuditIntegrityControllerVerify200ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuditIntegrityControllerVerify200Response> get serializer =>
      _$AuditIntegrityControllerVerify200ResponseSerializer();
}

class _$AuditIntegrityControllerVerify200ResponseSerializer
    implements PrimitiveSerializer<AuditIntegrityControllerVerify200Response> {
  @override
  final Iterable<Type> types = const [
    AuditIntegrityControllerVerify200Response,
    _$AuditIntegrityControllerVerify200Response,
  ];

  @override
  final String wireName = r'AuditIntegrityControllerVerify200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuditIntegrityControllerVerify200Response object, {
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
      specifiedType: const FullType(DurableProcessAuditIntegrityResultDto),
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
    AuditIntegrityControllerVerify200Response object, {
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
    required AuditIntegrityControllerVerify200ResponseBuilder result,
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
                      DurableProcessAuditIntegrityResultDto,
                    ),
                  )
                  as DurableProcessAuditIntegrityResultDto;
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
  AuditIntegrityControllerVerify200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuditIntegrityControllerVerify200ResponseBuilder();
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
