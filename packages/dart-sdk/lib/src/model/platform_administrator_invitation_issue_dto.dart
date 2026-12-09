//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_administrator_invitation_issue_dto.g.dart';

/// PlatformAdministratorInvitationIssueDto
///
/// Properties:
/// * [intentId]
/// * [leafSchoolId] - Leaf school of the path tenant
/// * [contactEmail] - Contact the invitation is delivered to
@BuiltValue()
abstract class PlatformAdministratorInvitationIssueDto
    implements
        Built<
          PlatformAdministratorInvitationIssueDto,
          PlatformAdministratorInvitationIssueDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school of the path tenant
  @BuiltValueField(wireName: r'leaf_school_id')
  String get leafSchoolId;

  /// Contact the invitation is delivered to
  @BuiltValueField(wireName: r'contact_email')
  String get contactEmail;

  PlatformAdministratorInvitationIssueDto._();

  factory PlatformAdministratorInvitationIssueDto([
    void updates(PlatformAdministratorInvitationIssueDtoBuilder b),
  ]) = _$PlatformAdministratorInvitationIssueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformAdministratorInvitationIssueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformAdministratorInvitationIssueDto> get serializer =>
      _$PlatformAdministratorInvitationIssueDtoSerializer();
}

class _$PlatformAdministratorInvitationIssueDtoSerializer
    implements PrimitiveSerializer<PlatformAdministratorInvitationIssueDto> {
  @override
  final Iterable<Type> types = const [
    PlatformAdministratorInvitationIssueDto,
    _$PlatformAdministratorInvitationIssueDto,
  ];

  @override
  final String wireName = r'PlatformAdministratorInvitationIssueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformAdministratorInvitationIssueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'leaf_school_id';
    yield serializers.serialize(
      object.leafSchoolId,
      specifiedType: const FullType(String),
    );
    yield r'contact_email';
    yield serializers.serialize(
      object.contactEmail,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformAdministratorInvitationIssueDto object, {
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
    required PlatformAdministratorInvitationIssueDtoBuilder result,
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
        case r'leaf_school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.leafSchoolId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformAdministratorInvitationIssueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformAdministratorInvitationIssueDtoBuilder();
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
