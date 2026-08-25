//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'organization_create_feature_flag_dto.g.dart';

/// OrganizationCreateFeatureFlagDto
///
/// Properties:
/// * [tenantId] - Ignored — tenant is taken from the JWT
/// * [featureKey] - Feature flag key (kebab-case)
/// * [isEnabled] - Enabled state for this tenant
/// * [rolloutPercentage] - Not persisted (no backing column)
/// * [metadata] - Not persisted (no backing column)
@BuiltValue()
abstract class OrganizationCreateFeatureFlagDto
    implements
        Built<
          OrganizationCreateFeatureFlagDto,
          OrganizationCreateFeatureFlagDtoBuilder
        > {
  /// Ignored — tenant is taken from the JWT
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  /// Feature flag key (kebab-case)
  @BuiltValueField(wireName: r'feature_key')
  String get featureKey;

  /// Enabled state for this tenant
  @BuiltValueField(wireName: r'is_enabled')
  bool get isEnabled;

  /// Not persisted (no backing column)
  @BuiltValueField(wireName: r'rollout_percentage')
  num? get rolloutPercentage;

  /// Not persisted (no backing column)
  @BuiltValueField(wireName: r'metadata')
  JsonObject? get metadata;

  OrganizationCreateFeatureFlagDto._();

  factory OrganizationCreateFeatureFlagDto([
    void updates(OrganizationCreateFeatureFlagDtoBuilder b),
  ]) = _$OrganizationCreateFeatureFlagDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OrganizationCreateFeatureFlagDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OrganizationCreateFeatureFlagDto> get serializer =>
      _$OrganizationCreateFeatureFlagDtoSerializer();
}

class _$OrganizationCreateFeatureFlagDtoSerializer
    implements PrimitiveSerializer<OrganizationCreateFeatureFlagDto> {
  @override
  final Iterable<Type> types = const [
    OrganizationCreateFeatureFlagDto,
    _$OrganizationCreateFeatureFlagDto,
  ];

  @override
  final String wireName = r'OrganizationCreateFeatureFlagDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OrganizationCreateFeatureFlagDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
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
    if (object.rolloutPercentage != null) {
      yield r'rollout_percentage';
      yield serializers.serialize(
        object.rolloutPercentage,
        specifiedType: const FullType(num),
      );
    }
    if (object.metadata != null) {
      yield r'metadata';
      yield serializers.serialize(
        object.metadata,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    OrganizationCreateFeatureFlagDto object, {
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
    required OrganizationCreateFeatureFlagDtoBuilder result,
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
        case r'rollout_percentage':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.rolloutPercentage = valueDes;
          break;
        case r'metadata':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.metadata = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OrganizationCreateFeatureFlagDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OrganizationCreateFeatureFlagDtoBuilder();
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
