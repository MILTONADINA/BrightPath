//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bff_invitation_accept_dto.g.dart';

/// BffInvitationAcceptDto
///
/// Properties:
/// * [token]
/// * [password]
@BuiltValue()
abstract class BffInvitationAcceptDto
    implements Built<BffInvitationAcceptDto, BffInvitationAcceptDtoBuilder> {
  @BuiltValueField(wireName: r'token')
  String get token;

  @BuiltValueField(wireName: r'password')
  String get password;

  BffInvitationAcceptDto._();

  factory BffInvitationAcceptDto([
    void updates(BffInvitationAcceptDtoBuilder b),
  ]) = _$BffInvitationAcceptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BffInvitationAcceptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BffInvitationAcceptDto> get serializer =>
      _$BffInvitationAcceptDtoSerializer();
}

class _$BffInvitationAcceptDtoSerializer
    implements PrimitiveSerializer<BffInvitationAcceptDto> {
  @override
  final Iterable<Type> types = const [
    BffInvitationAcceptDto,
    _$BffInvitationAcceptDto,
  ];

  @override
  final String wireName = r'BffInvitationAcceptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BffInvitationAcceptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'token';
    yield serializers.serialize(
      object.token,
      specifiedType: const FullType(String),
    );
    yield r'password';
    yield serializers.serialize(
      object.password,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BffInvitationAcceptDto object, {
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
    required BffInvitationAcceptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'token':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.token = valueDes;
          break;
        case r'password':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.password = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BffInvitationAcceptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BffInvitationAcceptDtoBuilder();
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
