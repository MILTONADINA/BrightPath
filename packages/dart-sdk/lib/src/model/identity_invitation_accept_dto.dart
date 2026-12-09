//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_invitation_accept_dto.g.dart';

/// IdentityInvitationAcceptDto
///
/// Properties:
/// * [intentId]
/// * [token] - The single-use secret from the delivered link
@BuiltValue()
abstract class IdentityInvitationAcceptDto
    implements
        Built<IdentityInvitationAcceptDto, IdentityInvitationAcceptDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The single-use secret from the delivered link
  @BuiltValueField(wireName: r'token')
  String get token;

  IdentityInvitationAcceptDto._();

  factory IdentityInvitationAcceptDto([
    void updates(IdentityInvitationAcceptDtoBuilder b),
  ]) = _$IdentityInvitationAcceptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityInvitationAcceptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityInvitationAcceptDto> get serializer =>
      _$IdentityInvitationAcceptDtoSerializer();
}

class _$IdentityInvitationAcceptDtoSerializer
    implements PrimitiveSerializer<IdentityInvitationAcceptDto> {
  @override
  final Iterable<Type> types = const [
    IdentityInvitationAcceptDto,
    _$IdentityInvitationAcceptDto,
  ];

  @override
  final String wireName = r'IdentityInvitationAcceptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityInvitationAcceptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'token';
    yield serializers.serialize(
      object.token,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityInvitationAcceptDto object, {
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
    required IdentityInvitationAcceptDtoBuilder result,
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
        case r'token':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.token = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityInvitationAcceptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityInvitationAcceptDtoBuilder();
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
