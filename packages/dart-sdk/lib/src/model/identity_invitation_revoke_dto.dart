//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_invitation_revoke_dto.g.dart';

/// IdentityInvitationRevokeDto
///
/// Properties:
/// * [intentId]
/// * [expectedVersion]
@BuiltValue()
abstract class IdentityInvitationRevokeDto
    implements
        Built<IdentityInvitationRevokeDto, IdentityInvitationRevokeDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  IdentityInvitationRevokeDto._();

  factory IdentityInvitationRevokeDto([
    void updates(IdentityInvitationRevokeDtoBuilder b),
  ]) = _$IdentityInvitationRevokeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityInvitationRevokeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityInvitationRevokeDto> get serializer =>
      _$IdentityInvitationRevokeDtoSerializer();
}

class _$IdentityInvitationRevokeDtoSerializer
    implements PrimitiveSerializer<IdentityInvitationRevokeDto> {
  @override
  final Iterable<Type> types = const [
    IdentityInvitationRevokeDto,
    _$IdentityInvitationRevokeDto,
  ];

  @override
  final String wireName = r'IdentityInvitationRevokeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityInvitationRevokeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityInvitationRevokeDto object, {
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
    required IdentityInvitationRevokeDtoBuilder result,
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityInvitationRevokeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityInvitationRevokeDtoBuilder();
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
