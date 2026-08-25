//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_invitation_response_dto.g.dart';

/// CreateInvitationResponseDto
///
/// Properties:
/// * [success]
/// * [invitationId] - Identifier of the pending invitation
/// * [invitationUrl] - Secure link where the invited user creates their account password
/// * [expiresAt]
/// * [notificationSent] - Whether the invitation email was delivered
/// * [notificationError] - Email delivery error, when delivery was unsuccessful
@BuiltValue()
abstract class CreateInvitationResponseDto
    implements
        Built<CreateInvitationResponseDto, CreateInvitationResponseDtoBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  /// Identifier of the pending invitation
  @BuiltValueField(wireName: r'invitation_id')
  String get invitationId;

  /// Secure link where the invited user creates their account password
  @BuiltValueField(wireName: r'invitation_url')
  String get invitationUrl;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  /// Whether the invitation email was delivered
  @BuiltValueField(wireName: r'notification_sent')
  bool get notificationSent;

  /// Email delivery error, when delivery was unsuccessful
  @BuiltValueField(wireName: r'notification_error')
  String? get notificationError;

  CreateInvitationResponseDto._();

  factory CreateInvitationResponseDto([
    void updates(CreateInvitationResponseDtoBuilder b),
  ]) = _$CreateInvitationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateInvitationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateInvitationResponseDto> get serializer =>
      _$CreateInvitationResponseDtoSerializer();
}

class _$CreateInvitationResponseDtoSerializer
    implements PrimitiveSerializer<CreateInvitationResponseDto> {
  @override
  final Iterable<Type> types = const [
    CreateInvitationResponseDto,
    _$CreateInvitationResponseDto,
  ];

  @override
  final String wireName = r'CreateInvitationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateInvitationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'invitation_id';
    yield serializers.serialize(
      object.invitationId,
      specifiedType: const FullType(String),
    );
    yield r'invitation_url';
    yield serializers.serialize(
      object.invitationUrl,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'notification_sent';
    yield serializers.serialize(
      object.notificationSent,
      specifiedType: const FullType(bool),
    );
    yield r'notification_error';
    yield object.notificationError == null
        ? null
        : serializers.serialize(
            object.notificationError,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateInvitationResponseDto object, {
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
    required CreateInvitationResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'invitation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invitationId = valueDes;
          break;
        case r'invitation_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invitationUrl = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'notification_sent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.notificationSent = valueDes;
          break;
        case r'notification_error':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.notificationError = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateInvitationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateInvitationResponseDtoBuilder();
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
