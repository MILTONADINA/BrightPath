//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_child_consent_policy_dto.g.dart';

/// UpdateChildConsentPolicyDto
///
/// Properties:
/// * [enabled] - Master switch — enforcement is off until enabled
/// * [minorAgeThreshold] - A student younger than this (years) is treated as a minor
/// * [consentBasis]
/// * [requireGuardianForMinor] - Require a named guardian + contact channel for a minor
@BuiltValue()
abstract class UpdateChildConsentPolicyDto
    implements
        Built<UpdateChildConsentPolicyDto, UpdateChildConsentPolicyDtoBuilder> {
  /// Master switch — enforcement is off until enabled
  @BuiltValueField(wireName: r'enabled')
  bool? get enabled;

  /// A student younger than this (years) is treated as a minor
  @BuiltValueField(wireName: r'minor_age_threshold')
  num? get minorAgeThreshold;

  @BuiltValueField(wireName: r'consent_basis')
  UpdateChildConsentPolicyDtoConsentBasisEnum? get consentBasis;
  // enum consentBasisEnum {  school_authorization,  verifiable_parental_consent,  };

  /// Require a named guardian + contact channel for a minor
  @BuiltValueField(wireName: r'require_guardian_for_minor')
  bool? get requireGuardianForMinor;

  UpdateChildConsentPolicyDto._();

  factory UpdateChildConsentPolicyDto([
    void updates(UpdateChildConsentPolicyDtoBuilder b),
  ]) = _$UpdateChildConsentPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateChildConsentPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateChildConsentPolicyDto> get serializer =>
      _$UpdateChildConsentPolicyDtoSerializer();
}

class _$UpdateChildConsentPolicyDtoSerializer
    implements PrimitiveSerializer<UpdateChildConsentPolicyDto> {
  @override
  final Iterable<Type> types = const [
    UpdateChildConsentPolicyDto,
    _$UpdateChildConsentPolicyDto,
  ];

  @override
  final String wireName = r'UpdateChildConsentPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateChildConsentPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.enabled != null) {
      yield r'enabled';
      yield serializers.serialize(
        object.enabled,
        specifiedType: const FullType(bool),
      );
    }
    if (object.minorAgeThreshold != null) {
      yield r'minor_age_threshold';
      yield serializers.serialize(
        object.minorAgeThreshold,
        specifiedType: const FullType(num),
      );
    }
    if (object.consentBasis != null) {
      yield r'consent_basis';
      yield serializers.serialize(
        object.consentBasis,
        specifiedType: const FullType(
          UpdateChildConsentPolicyDtoConsentBasisEnum,
        ),
      );
    }
    if (object.requireGuardianForMinor != null) {
      yield r'require_guardian_for_minor';
      yield serializers.serialize(
        object.requireGuardianForMinor,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateChildConsentPolicyDto object, {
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
    required UpdateChildConsentPolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enabled = valueDes;
          break;
        case r'minor_age_threshold':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.minorAgeThreshold = valueDes;
          break;
        case r'consent_basis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UpdateChildConsentPolicyDtoConsentBasisEnum,
                    ),
                  )
                  as UpdateChildConsentPolicyDtoConsentBasisEnum;
          result.consentBasis = valueDes;
          break;
        case r'require_guardian_for_minor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.requireGuardianForMinor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateChildConsentPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateChildConsentPolicyDtoBuilder();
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

class UpdateChildConsentPolicyDtoConsentBasisEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'school_authorization')
  static const UpdateChildConsentPolicyDtoConsentBasisEnum schoolAuthorization =
      _$updateChildConsentPolicyDtoConsentBasisEnum_schoolAuthorization;
  @BuiltValueEnumConst(wireName: r'verifiable_parental_consent')
  static const UpdateChildConsentPolicyDtoConsentBasisEnum
  verifiableParentalConsent =
      _$updateChildConsentPolicyDtoConsentBasisEnum_verifiableParentalConsent;

  static Serializer<UpdateChildConsentPolicyDtoConsentBasisEnum>
  get serializer => _$updateChildConsentPolicyDtoConsentBasisEnumSerializer;

  const UpdateChildConsentPolicyDtoConsentBasisEnum._(String name)
    : super(name);

  static BuiltSet<UpdateChildConsentPolicyDtoConsentBasisEnum> get values =>
      _$updateChildConsentPolicyDtoConsentBasisEnumValues;
  static UpdateChildConsentPolicyDtoConsentBasisEnum valueOf(String name) =>
      _$updateChildConsentPolicyDtoConsentBasisEnumValueOf(name);
}
