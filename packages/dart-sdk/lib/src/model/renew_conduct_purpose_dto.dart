//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'renew_conduct_purpose_dto.g.dart';

/// RenewConductPurposeDto
///
/// Properties:
/// * [organizationId]
/// * [intentId]
/// * [authorityGrantId] - Exact current school-named approver grant
/// * [expectedAuthorityVersion]
/// * [policyVersionId] - Exact school policy version bound into the approver grant purpose
/// * [expectedVersion] - 0 for initial creation; exact current version otherwise
/// * [reasonCode]
/// * [expiresAt]
@BuiltValue()
abstract class RenewConductPurposeDto
    implements Built<RenewConductPurposeDto, RenewConductPurposeDtoBuilder> {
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

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  RenewConductPurposeDto._();

  factory RenewConductPurposeDto(
          [void updates(RenewConductPurposeDtoBuilder b)]) =
      _$RenewConductPurposeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RenewConductPurposeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RenewConductPurposeDto> get serializer =>
      _$RenewConductPurposeDtoSerializer();
}

class _$RenewConductPurposeDtoSerializer
    implements PrimitiveSerializer<RenewConductPurposeDto> {
  @override
  final Iterable<Type> types = const [
    RenewConductPurposeDto,
    _$RenewConductPurposeDto
  ];

  @override
  final String wireName = r'RenewConductPurposeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RenewConductPurposeDto object, {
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
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RenewConductPurposeDto object, {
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
    required RenewConductPurposeDtoBuilder result,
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
        case r'expires_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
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
  RenewConductPurposeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RenewConductPurposeDtoBuilder();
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
