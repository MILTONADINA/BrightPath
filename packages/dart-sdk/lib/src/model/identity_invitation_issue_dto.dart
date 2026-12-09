//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_invitation_issue_dto.g.dart';

/// IdentityInvitationIssueDto
///
/// Properties:
/// * [intentId]
/// * [organizationId] - Leaf school the invitation is bound to
/// * [contactEmail] - Contact the invitation is delivered to
/// * [capabilityCeilingRef] - Opaque grant-ceiling reference within the inviter ceiling
/// * [purpose] - Ceremony purpose (P3 matrix G-10). staff (default) issues an OWNER-INVITE-001 staff invitation. guardian names one existing live guardian learner relationship whose party is not yet bound; acceptance binds that party and grants nothing else.
/// * [relationshipId] - P3 G-10 guardian purpose only: the existing learner relationship at this school the invitation is bound to. Required with purpose guardian and refused for a staff invitation.
@BuiltValue()
abstract class IdentityInvitationIssueDto
    implements
        Built<IdentityInvitationIssueDto, IdentityInvitationIssueDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school the invitation is bound to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Contact the invitation is delivered to
  @BuiltValueField(wireName: r'contact_email')
  String get contactEmail;

  /// Opaque grant-ceiling reference within the inviter ceiling
  @BuiltValueField(wireName: r'capability_ceiling_ref')
  String get capabilityCeilingRef;

  /// Ceremony purpose (P3 matrix G-10). staff (default) issues an OWNER-INVITE-001 staff invitation. guardian names one existing live guardian learner relationship whose party is not yet bound; acceptance binds that party and grants nothing else.
  @BuiltValueField(wireName: r'purpose')
  IdentityInvitationIssueDtoPurposeEnum? get purpose;
  // enum purposeEnum {  staff,  guardian,  };

  /// P3 G-10 guardian purpose only: the existing learner relationship at this school the invitation is bound to. Required with purpose guardian and refused for a staff invitation.
  @BuiltValueField(wireName: r'relationship_id')
  String? get relationshipId;

  IdentityInvitationIssueDto._();

  factory IdentityInvitationIssueDto([
    void updates(IdentityInvitationIssueDtoBuilder b),
  ]) = _$IdentityInvitationIssueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityInvitationIssueDtoBuilder b) =>
      b..purpose = IdentityInvitationIssueDtoPurposeEnum.valueOf('staff');

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityInvitationIssueDto> get serializer =>
      _$IdentityInvitationIssueDtoSerializer();
}

class _$IdentityInvitationIssueDtoSerializer
    implements PrimitiveSerializer<IdentityInvitationIssueDto> {
  @override
  final Iterable<Type> types = const [
    IdentityInvitationIssueDto,
    _$IdentityInvitationIssueDto,
  ];

  @override
  final String wireName = r'IdentityInvitationIssueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityInvitationIssueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'contact_email';
    yield serializers.serialize(
      object.contactEmail,
      specifiedType: const FullType(String),
    );
    yield r'capability_ceiling_ref';
    yield serializers.serialize(
      object.capabilityCeilingRef,
      specifiedType: const FullType(String),
    );
    if (object.purpose != null) {
      yield r'purpose';
      yield serializers.serialize(
        object.purpose,
        specifiedType: const FullType(IdentityInvitationIssueDtoPurposeEnum),
      );
    }
    if (object.relationshipId != null) {
      yield r'relationship_id';
      yield serializers.serialize(
        object.relationshipId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityInvitationIssueDto object, {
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
    required IdentityInvitationIssueDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'contact_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contactEmail = valueDes;
          break;
        case r'capability_ceiling_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.capabilityCeilingRef = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IdentityInvitationIssueDtoPurposeEnum,
                    ),
                  )
                  as IdentityInvitationIssueDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'relationship_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.relationshipId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityInvitationIssueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityInvitationIssueDtoBuilder();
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

class IdentityInvitationIssueDtoPurposeEnum extends EnumClass {
  /// Ceremony purpose (P3 matrix G-10). staff (default) issues an OWNER-INVITE-001 staff invitation. guardian names one existing live guardian learner relationship whose party is not yet bound; acceptance binds that party and grants nothing else.
  @BuiltValueEnumConst(wireName: r'staff')
  static const IdentityInvitationIssueDtoPurposeEnum staff =
      _$identityInvitationIssueDtoPurposeEnum_staff;

  /// Ceremony purpose (P3 matrix G-10). staff (default) issues an OWNER-INVITE-001 staff invitation. guardian names one existing live guardian learner relationship whose party is not yet bound; acceptance binds that party and grants nothing else.
  @BuiltValueEnumConst(wireName: r'guardian')
  static const IdentityInvitationIssueDtoPurposeEnum guardian =
      _$identityInvitationIssueDtoPurposeEnum_guardian;

  static Serializer<IdentityInvitationIssueDtoPurposeEnum> get serializer =>
      _$identityInvitationIssueDtoPurposeEnumSerializer;

  const IdentityInvitationIssueDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<IdentityInvitationIssueDtoPurposeEnum> get values =>
      _$identityInvitationIssueDtoPurposeEnumValues;
  static IdentityInvitationIssueDtoPurposeEnum valueOf(String name) =>
      _$identityInvitationIssueDtoPurposeEnumValueOf(name);
}
