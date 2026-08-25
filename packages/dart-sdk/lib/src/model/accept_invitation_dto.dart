//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'accept_invitation_dto.g.dart';

/// AcceptInvitationDto
///
/// Properties:
/// * [invitationToken] - Invitation token from the invitation link
@BuiltValue()
abstract class AcceptInvitationDto
    implements Built<AcceptInvitationDto, AcceptInvitationDtoBuilder> {
  /// Invitation token from the invitation link
  @BuiltValueField(wireName: r'invitationToken')
  String get invitationToken;

  AcceptInvitationDto._();

  factory AcceptInvitationDto([void updates(AcceptInvitationDtoBuilder b)]) =
      _$AcceptInvitationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcceptInvitationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcceptInvitationDto> get serializer =>
      _$AcceptInvitationDtoSerializer();
}

class _$AcceptInvitationDtoSerializer
    implements PrimitiveSerializer<AcceptInvitationDto> {
  @override
  final Iterable<Type> types = const [
    AcceptInvitationDto,
    _$AcceptInvitationDto,
  ];

  @override
  final String wireName = r'AcceptInvitationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcceptInvitationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invitationToken';
    yield serializers.serialize(
      object.invitationToken,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcceptInvitationDto object, {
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
    required AcceptInvitationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'invitationToken':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invitationToken = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcceptInvitationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcceptInvitationDtoBuilder();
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
