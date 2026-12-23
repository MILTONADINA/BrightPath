//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'appoint_conduct_authority_dto.g.dart';

/// AppointConductAuthorityDto
///
/// Properties:
/// * [organizationId]
/// * [intentId]
/// * [authorityGrantId] - Exact current school-named approver grant
/// * [expectedAuthorityVersion]
/// * [policyVersionId] - Exact school policy version bound into the approver grant purpose
/// * [expectedVersion] - 0 for initial creation; exact current version otherwise
/// * [reasonCode]
/// * [principalId]
/// * [capability]
@BuiltValue()
abstract class AppointConductAuthorityDto
    implements
        Built<AppointConductAuthorityDto, AppointConductAuthorityDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Exact current school-named approver grant
  @BuiltValueField(wireName: r'authority_grant_id')
  String get authorityGrantId;

  @BuiltValueField(wireName: r'expected_authority_version')
  num get expectedAuthorityVersion;

  /// Exact school policy version bound into the approver grant purpose
  @BuiltValueField(wireName: r'policy_version_id')
  String get policyVersionId;

  /// 0 for initial creation; exact current version otherwise
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'reason_code')
  String get reasonCode;

  @BuiltValueField(wireName: r'principal_id')
  String get principalId;

  @BuiltValueField(wireName: r'capability')
  AppointConductAuthorityDtoCapabilityEnum get capability;
  // enum capabilityEnum {  conduct_safety_authority,  conduct_retention_operator,  };

  AppointConductAuthorityDto._();

  factory AppointConductAuthorityDto(
          [void updates(AppointConductAuthorityDtoBuilder b)]) =
      _$AppointConductAuthorityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AppointConductAuthorityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AppointConductAuthorityDto> get serializer =>
      _$AppointConductAuthorityDtoSerializer();
}

class _$AppointConductAuthorityDtoSerializer
    implements PrimitiveSerializer<AppointConductAuthorityDto> {
  @override
  final Iterable<Type> types = const [
    AppointConductAuthorityDto,
    _$AppointConductAuthorityDto
  ];

  @override
  final String wireName = r'AppointConductAuthorityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AppointConductAuthorityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'authority_grant_id';
    yield serializers.serialize(
      object.authorityGrantId,
      specifiedType: const FullType(String),
    );
    yield r'expected_authority_version';
    yield serializers.serialize(
      object.expectedAuthorityVersion,
      specifiedType: const FullType(num),
    );
    yield r'policy_version_id';
    yield serializers.serialize(
      object.policyVersionId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(String),
    );
    yield r'principal_id';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
    yield r'capability';
    yield serializers.serialize(
      object.capability,
      specifiedType: const FullType(AppointConductAuthorityDtoCapabilityEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AppointConductAuthorityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AppointConductAuthorityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'authority_grant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.authorityGrantId = valueDes;
          break;
        case r'expected_authority_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedAuthorityVersion = valueDes;
          break;
        case r'policy_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyVersionId = valueDes;
          break;
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        case r'reason_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reasonCode = valueDes;
          break;
        case r'principal_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.principalId = valueDes;
          break;
        case r'capability':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AppointConductAuthorityDtoCapabilityEnum),
          ) as AppointConductAuthorityDtoCapabilityEnum;
          result.capability = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AppointConductAuthorityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AppointConductAuthorityDtoBuilder();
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

class AppointConductAuthorityDtoCapabilityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'conduct_safety_authority')
  static const AppointConductAuthorityDtoCapabilityEnum conductSafetyAuthority =
      _$appointConductAuthorityDtoCapabilityEnum_conductSafetyAuthority;
  @BuiltValueEnumConst(wireName: r'conduct_retention_operator')
  static const AppointConductAuthorityDtoCapabilityEnum
      conductRetentionOperator =
      _$appointConductAuthorityDtoCapabilityEnum_conductRetentionOperator;

  static Serializer<AppointConductAuthorityDtoCapabilityEnum> get serializer =>
      _$appointConductAuthorityDtoCapabilityEnumSerializer;

  const AppointConductAuthorityDtoCapabilityEnum._(String name) : super(name);

  static BuiltSet<AppointConductAuthorityDtoCapabilityEnum> get values =>
      _$appointConductAuthorityDtoCapabilityEnumValues;
  static AppointConductAuthorityDtoCapabilityEnum valueOf(String name) =>
      _$appointConductAuthorityDtoCapabilityEnumValueOf(name);
}
