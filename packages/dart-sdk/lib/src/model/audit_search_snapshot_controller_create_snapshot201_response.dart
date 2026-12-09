//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/tenant_isolation_audit_snapshot_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'audit_search_snapshot_controller_create_snapshot201_response.g.dart';

/// AuditSearchSnapshotControllerCreateSnapshot201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AuditSearchSnapshotControllerCreateSnapshot201Response
    implements
        Built<
          AuditSearchSnapshotControllerCreateSnapshot201Response,
          AuditSearchSnapshotControllerCreateSnapshot201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TenantIsolationAuditSnapshotDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AuditSearchSnapshotControllerCreateSnapshot201Response._();

  factory AuditSearchSnapshotControllerCreateSnapshot201Response([
    void updates(
      AuditSearchSnapshotControllerCreateSnapshot201ResponseBuilder b,
    ),
  ]) = _$AuditSearchSnapshotControllerCreateSnapshot201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AuditSearchSnapshotControllerCreateSnapshot201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AuditSearchSnapshotControllerCreateSnapshot201Response>
  get serializer =>
      _$AuditSearchSnapshotControllerCreateSnapshot201ResponseSerializer();
}

class _$AuditSearchSnapshotControllerCreateSnapshot201ResponseSerializer
    implements
        PrimitiveSerializer<
          AuditSearchSnapshotControllerCreateSnapshot201Response
        > {
  @override
  final Iterable<Type> types = const [
    AuditSearchSnapshotControllerCreateSnapshot201Response,
    _$AuditSearchSnapshotControllerCreateSnapshot201Response,
  ];

  @override
  final String wireName =
      r'AuditSearchSnapshotControllerCreateSnapshot201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AuditSearchSnapshotControllerCreateSnapshot201Response object, {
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
      specifiedType: const FullType(TenantIsolationAuditSnapshotDto),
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
    AuditSearchSnapshotControllerCreateSnapshot201Response object, {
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
    required AuditSearchSnapshotControllerCreateSnapshot201ResponseBuilder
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
                      TenantIsolationAuditSnapshotDto,
                    ),
                  )
                  as TenantIsolationAuditSnapshotDto;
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
  AuditSearchSnapshotControllerCreateSnapshot201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AuditSearchSnapshotControllerCreateSnapshot201ResponseBuilder();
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
