//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_invitation_issued_dto.g.dart';

/// IdentityInvitationIssuedDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [expiresAt]
/// * [version]
@BuiltValue()
abstract class IdentityInvitationIssuedDto
    implements
        Built<IdentityInvitationIssuedDto, IdentityInvitationIssuedDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'expires_at')
  String get expiresAt;

  @BuiltValueField(wireName: r'version')
  num get version;

  IdentityInvitationIssuedDto._();

  factory IdentityInvitationIssuedDto([
    void updates(IdentityInvitationIssuedDtoBuilder b),
  ]) = _$IdentityInvitationIssuedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityInvitationIssuedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityInvitationIssuedDto> get serializer =>
      _$IdentityInvitationIssuedDtoSerializer();
}

class _$IdentityInvitationIssuedDtoSerializer
    implements PrimitiveSerializer<IdentityInvitationIssuedDto> {
  @override
  final Iterable<Type> types = const [
    IdentityInvitationIssuedDto,
    _$IdentityInvitationIssuedDto,
  ];

  @override
  final String wireName = r'IdentityInvitationIssuedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityInvitationIssuedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityInvitationIssuedDto object, {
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
    required IdentityInvitationIssuedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiresAt = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityInvitationIssuedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityInvitationIssuedDtoBuilder();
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
