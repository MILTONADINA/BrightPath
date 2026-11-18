//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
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

  IdentityInvitationIssueDto._();

  factory IdentityInvitationIssueDto([
    void updates(IdentityInvitationIssueDtoBuilder b),
  ]) = _$IdentityInvitationIssueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityInvitationIssueDtoBuilder b) => b;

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
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'contact_email':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.contactEmail = valueDes;
          break;
        case r'capability_ceiling_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.capabilityCeilingRef = valueDes;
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
