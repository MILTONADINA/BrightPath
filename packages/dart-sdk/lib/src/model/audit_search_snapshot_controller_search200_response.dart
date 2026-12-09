//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/tenant_isolation_audit_search_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'audit_search_snapshot_controller_search200_response.g.dart';

/// AuditSearchSnapshotControllerSearch200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AuditSearchSnapshotControllerSearch200Response
    implements
        Built<
          AuditSearchSnapshotControllerSearch200Response,
          AuditSearchSnapshotControllerSearch200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TenantIsolationAuditSearchResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AuditSearchSnapshotControllerSearch200Response._();

  factory AuditSearchSnapshotControllerSearch200Response([
    void updates(AuditSearchSnapshotControllerSearch200ResponseBuilder b),
  ]) = _$AuditSearchSnapshotControllerSearch200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AuditSearchSnapshotControllerSearch200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuditSearchSnapshotControllerSearch200Response>
  get serializer =>
      _$AuditSearchSnapshotControllerSearch200ResponseSerializer();
}

class _$AuditSearchSnapshotControllerSearch200ResponseSerializer
    implements
        PrimitiveSerializer<AuditSearchSnapshotControllerSearch200Response> {
  @override
  final Iterable<Type> types = const [
    AuditSearchSnapshotControllerSearch200Response,
    _$AuditSearchSnapshotControllerSearch200Response,
  ];

  @override
  final String wireName = r'AuditSearchSnapshotControllerSearch200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuditSearchSnapshotControllerSearch200Response object, {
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
      specifiedType: const FullType(TenantIsolationAuditSearchResponseDto),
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
    AuditSearchSnapshotControllerSearch200Response object, {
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
    required AuditSearchSnapshotControllerSearch200ResponseBuilder result,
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
                      TenantIsolationAuditSearchResponseDto,
                    ),
                  )
                  as TenantIsolationAuditSearchResponseDto;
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
  AuditSearchSnapshotControllerSearch200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AuditSearchSnapshotControllerSearch200ResponseBuilder();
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
