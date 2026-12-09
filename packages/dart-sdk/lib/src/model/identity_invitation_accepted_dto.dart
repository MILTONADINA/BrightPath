//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_invitation_accepted_dto.g.dart';

/// IdentityInvitationAcceptedDto
///
/// Properties:
/// * [invitationId]
/// * [grantId] - Opaque grant reference issued by the grant port; for a guardian invitation (P3 G-10) the learner relationship whose party binding acceptance granted
@BuiltValue()
abstract class IdentityInvitationAcceptedDto
    implements
        Built<
          IdentityInvitationAcceptedDto,
          IdentityInvitationAcceptedDtoBuilder
        > {
  @BuiltValueField(wireName: r'invitation_id')
  String get invitationId;

  /// Opaque grant reference issued by the grant port; for a guardian invitation (P3 G-10) the learner relationship whose party binding acceptance granted
  @BuiltValueField(wireName: r'grant_id')
  String get grantId;

  IdentityInvitationAcceptedDto._();

  factory IdentityInvitationAcceptedDto([
    void updates(IdentityInvitationAcceptedDtoBuilder b),
  ]) = _$IdentityInvitationAcceptedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityInvitationAcceptedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityInvitationAcceptedDto> get serializer =>
      _$IdentityInvitationAcceptedDtoSerializer();
}

class _$IdentityInvitationAcceptedDtoSerializer
    implements PrimitiveSerializer<IdentityInvitationAcceptedDto> {
  @override
  final Iterable<Type> types = const [
    IdentityInvitationAcceptedDto,
    _$IdentityInvitationAcceptedDto,
  ];

  @override
  final String wireName = r'IdentityInvitationAcceptedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityInvitationAcceptedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invitation_id';
    yield serializers.serialize(
      object.invitationId,
      specifiedType: const FullType(String),
    );
    yield r'grant_id';
    yield serializers.serialize(
      object.grantId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityInvitationAcceptedDto object, {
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
    required IdentityInvitationAcceptedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'invitation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invitationId = valueDes;
          break;
        case r'grant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grantId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityInvitationAcceptedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityInvitationAcceptedDtoBuilder();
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
