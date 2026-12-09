//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_audit_verify_dto.g.dart';

/// SecurityAuditVerifyDto
///
/// Properties:
/// * [tenantId] - Target tenant; only a support principal under an exceptional grant supplies it. A tenant principal always acts in its session tenant.
/// * [manifest] - A downloaded export manifest to verify against the live store
/// * [fromSequence] - Live range start (when no manifest)
/// * [throughSequence] - Live range end (at most 100,000 facts per call)
@BuiltValue()
abstract class SecurityAuditVerifyDto
    implements Built<SecurityAuditVerifyDto, SecurityAuditVerifyDtoBuilder> {
  /// Target tenant; only a support principal under an exceptional grant supplies it. A tenant principal always acts in its session tenant.
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// A downloaded export manifest to verify against the live store
  @BuiltValueField(wireName: r'manifest')
  BuiltMap<String, JsonObject?>? get manifest;

  /// Live range start (when no manifest)
  @BuiltValueField(wireName: r'from_sequence')
  num? get fromSequence;

  /// Live range end (at most 100,000 facts per call)
  @BuiltValueField(wireName: r'through_sequence')
  num? get throughSequence;

  SecurityAuditVerifyDto._();

  factory SecurityAuditVerifyDto([
    void updates(SecurityAuditVerifyDtoBuilder b),
  ]) = _$SecurityAuditVerifyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityAuditVerifyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityAuditVerifyDto> get serializer =>
      _$SecurityAuditVerifyDtoSerializer();
}

class _$SecurityAuditVerifyDtoSerializer
    implements PrimitiveSerializer<SecurityAuditVerifyDto> {
  @override
  final Iterable<Type> types = const [
    SecurityAuditVerifyDto,
    _$SecurityAuditVerifyDto,
  ];

  @override
  final String wireName = r'SecurityAuditVerifyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityAuditVerifyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.manifest != null) {
      yield r'manifest';
      yield serializers.serialize(
        object.manifest,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
    if (object.fromSequence != null) {
      yield r'from_sequence';
      yield serializers.serialize(
        object.fromSequence,
        specifiedType: const FullType(num),
      );
    }
    if (object.throughSequence != null) {
      yield r'through_sequence';
      yield serializers.serialize(
        object.throughSequence,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityAuditVerifyDto object, {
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
    required SecurityAuditVerifyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'manifest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.manifest.replace(valueDes);
          break;
        case r'from_sequence':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.fromSequence = valueDes;
          break;
        case r'through_sequence':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.throughSequence = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityAuditVerifyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityAuditVerifyDtoBuilder();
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
