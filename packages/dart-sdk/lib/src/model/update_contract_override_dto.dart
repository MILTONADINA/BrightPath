//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_contract_override_dto.g.dart';

/// UpdateContractOverrideDto
///
/// Properties:
/// * [featureKey]
/// * [isEnabled]
/// * [overrideValue]
/// * [reason]
/// * [expiresAt]
@BuiltValue()
abstract class UpdateContractOverrideDto
    implements
        Built<UpdateContractOverrideDto, UpdateContractOverrideDtoBuilder> {
  @BuiltValueField(wireName: r'feature_key')
  String? get featureKey;

  @BuiltValueField(wireName: r'is_enabled')
  bool? get isEnabled;

  @BuiltValueField(wireName: r'override_value')
  String? get overrideValue;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'expires_at')
  String? get expiresAt;

  UpdateContractOverrideDto._();

  factory UpdateContractOverrideDto([
    void updates(UpdateContractOverrideDtoBuilder b),
  ]) = _$UpdateContractOverrideDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateContractOverrideDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateContractOverrideDto> get serializer =>
      _$UpdateContractOverrideDtoSerializer();
}

class _$UpdateContractOverrideDtoSerializer
    implements PrimitiveSerializer<UpdateContractOverrideDto> {
  @override
  final Iterable<Type> types = const [
    UpdateContractOverrideDto,
    _$UpdateContractOverrideDto,
  ];

  @override
  final String wireName = r'UpdateContractOverrideDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateContractOverrideDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.featureKey != null) {
      yield r'feature_key';
      yield serializers.serialize(
        object.featureKey,
        specifiedType: const FullType(String),
      );
    }
    if (object.isEnabled != null) {
      yield r'is_enabled';
      yield serializers.serialize(
        object.isEnabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.overrideValue != null) {
      yield r'override_value';
      yield serializers.serialize(
        object.overrideValue,
        specifiedType: const FullType.nullable(String),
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
    UpdateContractOverrideDto object, {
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
    required UpdateContractOverrideDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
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
  UpdateContractOverrideDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateContractOverrideDtoBuilder();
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
