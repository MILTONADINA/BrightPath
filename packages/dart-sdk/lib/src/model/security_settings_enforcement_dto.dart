//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/security_keys_supply_chain_posture_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_settings_enforcement_dto.g.dart';

/// SecuritySettingsEnforcementDto
///
/// Properties:
/// * [requireMfa]
/// * [lockout]
/// * [passwordPolicy]
/// * [ipWhitelist]
/// * [sessionPolicy]
/// * [notes]
/// * [supplyChain] - Supply-chain and key-version posture; all false without current evidence
@BuiltValue()
abstract class SecuritySettingsEnforcementDto
    implements
        Built<
          SecuritySettingsEnforcementDto,
          SecuritySettingsEnforcementDtoBuilder
        > {
  @BuiltValueField(wireName: r'require_mfa')
  bool get requireMfa;

  @BuiltValueField(wireName: r'lockout')
  bool get lockout;

  @BuiltValueField(wireName: r'password_policy')
  bool get passwordPolicy;

  @BuiltValueField(wireName: r'ip_whitelist')
  bool get ipWhitelist;

  @BuiltValueField(wireName: r'session_policy')
  bool get sessionPolicy;

  @BuiltValueField(wireName: r'notes')
  BuiltList<String> get notes;

  /// Supply-chain and key-version posture; all false without current evidence
  @BuiltValueField(wireName: r'supply_chain')
  SecurityKeysSupplyChainPostureDto? get supplyChain;

  SecuritySettingsEnforcementDto._();

  factory SecuritySettingsEnforcementDto([
    void updates(SecuritySettingsEnforcementDtoBuilder b),
  ]) = _$SecuritySettingsEnforcementDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecuritySettingsEnforcementDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecuritySettingsEnforcementDto> get serializer =>
      _$SecuritySettingsEnforcementDtoSerializer();
}

class _$SecuritySettingsEnforcementDtoSerializer
    implements PrimitiveSerializer<SecuritySettingsEnforcementDto> {
  @override
  final Iterable<Type> types = const [
    SecuritySettingsEnforcementDto,
    _$SecuritySettingsEnforcementDto,
  ];

  @override
  final String wireName = r'SecuritySettingsEnforcementDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecuritySettingsEnforcementDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'require_mfa';
    yield serializers.serialize(
      object.requireMfa,
      specifiedType: const FullType(bool),
    );
    yield r'lockout';
    yield serializers.serialize(
      object.lockout,
      specifiedType: const FullType(bool),
    );
    yield r'password_policy';
    yield serializers.serialize(
      object.passwordPolicy,
      specifiedType: const FullType(bool),
    );
    yield r'ip_whitelist';
    yield serializers.serialize(
      object.ipWhitelist,
      specifiedType: const FullType(bool),
    );
    yield r'session_policy';
    yield serializers.serialize(
      object.sessionPolicy,
      specifiedType: const FullType(bool),
    );
    yield r'notes';
    yield serializers.serialize(
      object.notes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.supplyChain != null) {
      yield r'supply_chain';
      yield serializers.serialize(
        object.supplyChain,
        specifiedType: const FullType(SecurityKeysSupplyChainPostureDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SecuritySettingsEnforcementDto object, {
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
    required SecuritySettingsEnforcementDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'require_mfa':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.requireMfa = valueDes;
          break;
        case r'lockout':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.lockout = valueDes;
          break;
        case r'password_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.passwordPolicy = valueDes;
          break;
        case r'ip_whitelist':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.ipWhitelist = valueDes;
          break;
        case r'session_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.sessionPolicy = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.notes.replace(valueDes);
          break;
        case r'supply_chain':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SecurityKeysSupplyChainPostureDto,
                    ),
                  )
                  as SecurityKeysSupplyChainPostureDto;
          result.supplyChain.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecuritySettingsEnforcementDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecuritySettingsEnforcementDtoBuilder();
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
