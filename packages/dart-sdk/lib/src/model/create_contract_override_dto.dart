//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_contract_override_dto.g.dart';

/// CreateContractOverrideDto
///
/// Properties:
/// * [tenantId] - Target tenant (cross-tenant admin)
/// * [featureKey] - Feature / limit key being overridden
/// * [isEnabled] - Whether the override is enabled
/// * [overrideValue] - Numeric override value
/// * [reason] - Reason for the override
/// * [expiresAt] - Expiry date
@BuiltValue()
abstract class CreateContractOverrideDto
    implements
        Built<CreateContractOverrideDto, CreateContractOverrideDtoBuilder> {
  /// Target tenant (cross-tenant admin)
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  /// Feature / limit key being overridden
  @BuiltValueField(wireName: r'feature_key')
  String get featureKey;

  /// Whether the override is enabled
  @BuiltValueField(wireName: r'is_enabled')
  bool get isEnabled;

  /// Numeric override value
  @BuiltValueField(wireName: r'override_value')
  JsonObject? get overrideValue;

  /// Reason for the override
  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Expiry date
  @BuiltValueField(wireName: r'expires_at')
  String? get expiresAt;

  CreateContractOverrideDto._();

  factory CreateContractOverrideDto([
    void updates(CreateContractOverrideDtoBuilder b),
  ]) = _$CreateContractOverrideDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateContractOverrideDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateContractOverrideDto> get serializer =>
      _$CreateContractOverrideDtoSerializer();
}

class _$CreateContractOverrideDtoSerializer
    implements PrimitiveSerializer<CreateContractOverrideDto> {
  @override
  final Iterable<Type> types = const [
    CreateContractOverrideDto,
    _$CreateContractOverrideDto,
  ];

  @override
  final String wireName = r'CreateContractOverrideDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateContractOverrideDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'feature_key';
    yield serializers.serialize(
      object.featureKey,
      specifiedType: const FullType(String),
    );
    yield r'is_enabled';
    yield serializers.serialize(
      object.isEnabled,
      specifiedType: const FullType(bool),
    );
    if (object.overrideValue != null) {
      yield r'override_value';
      yield serializers.serialize(
        object.overrideValue,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.expiresAt != null) {
      yield r'expires_at';
      yield serializers.serialize(
        object.expiresAt,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateContractOverrideDto object, {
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
    required CreateContractOverrideDtoBuilder result,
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
        case r'feature_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.featureKey = valueDes;
          break;
        case r'is_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isEnabled = valueDes;
          break;
        case r'override_value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.overrideValue = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateContractOverrideDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateContractOverrideDtoBuilder();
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
