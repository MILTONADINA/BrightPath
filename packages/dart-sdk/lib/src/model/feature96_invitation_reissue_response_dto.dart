//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_invitation_reissue_response_dto.g.dart';

/// Feature96InvitationReissueResponseDto
///
/// Properties:
/// * [invitationId] - The NEW invitation id
/// * [replacedInvitationId] - The revoked invitation this one replaces
/// * [status]
/// * [expiresAt] - Fixed at issue: 72 hours, never extended
/// * [version] - New invitation version (base_version for a later revoke)
/// * [deliveryConfirmed] - true when the mail operation accepted the new link, false when delivery is not confirmed, null on an idempotent replay (no second e-mail is sent)
@BuiltValue()
abstract class Feature96InvitationReissueResponseDto
    implements
        Built<
          Feature96InvitationReissueResponseDto,
          Feature96InvitationReissueResponseDtoBuilder
        > {
  /// The NEW invitation id
  @BuiltValueField(wireName: r'invitation_id')
  String get invitationId;

  /// The revoked invitation this one replaces
  @BuiltValueField(wireName: r'replaced_invitation_id')
  String get replacedInvitationId;

  @BuiltValueField(wireName: r'status')
  Feature96InvitationReissueResponseDtoStatusEnum get status;
  // enum statusEnum {  pending,  };

  /// Fixed at issue: 72 hours, never extended
  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  /// New invitation version (base_version for a later revoke)
  @BuiltValueField(wireName: r'version')
  String get version;

  /// true when the mail operation accepted the new link, false when delivery is not confirmed, null on an idempotent replay (no second e-mail is sent)
  @BuiltValueField(wireName: r'delivery_confirmed')
  bool? get deliveryConfirmed;

  Feature96InvitationReissueResponseDto._();

  factory Feature96InvitationReissueResponseDto([
    void updates(Feature96InvitationReissueResponseDtoBuilder b),
  ]) = _$Feature96InvitationReissueResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96InvitationReissueResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96InvitationReissueResponseDto> get serializer =>
      _$Feature96InvitationReissueResponseDtoSerializer();
}

class _$Feature96InvitationReissueResponseDtoSerializer
    implements PrimitiveSerializer<Feature96InvitationReissueResponseDto> {
  @override
  final Iterable<Type> types = const [
    Feature96InvitationReissueResponseDto,
    _$Feature96InvitationReissueResponseDto,
  ];

  @override
  final String wireName = r'Feature96InvitationReissueResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96InvitationReissueResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invitation_id';
    yield serializers.serialize(
      object.invitationId,
      specifiedType: const FullType(String),
    );
    yield r'replaced_invitation_id';
    yield serializers.serialize(
      object.replacedInvitationId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        Feature96InvitationReissueResponseDtoStatusEnum,
      ),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(String),
    );
    yield r'delivery_confirmed';
    yield object.deliveryConfirmed == null
        ? null
        : serializers.serialize(
            object.deliveryConfirmed,
            specifiedType: const FullType.nullable(bool),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature96InvitationReissueResponseDto object, {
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
    required Feature96InvitationReissueResponseDtoBuilder result,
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
        case r'replaced_invitation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.replacedInvitationId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      Feature96InvitationReissueResponseDtoStatusEnum,
                    ),
                  )
                  as Feature96InvitationReissueResponseDtoStatusEnum;
          result.status = valueDes;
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
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.version = valueDes;
          break;
        case r'delivery_confirmed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.deliveryConfirmed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Feature96InvitationReissueResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96InvitationReissueResponseDtoBuilder();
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

class Feature96InvitationReissueResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const Feature96InvitationReissueResponseDtoStatusEnum pending =
      _$feature96InvitationReissueResponseDtoStatusEnum_pending;

  static Serializer<Feature96InvitationReissueResponseDtoStatusEnum>
  get serializer => _$feature96InvitationReissueResponseDtoStatusEnumSerializer;

  const Feature96InvitationReissueResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<Feature96InvitationReissueResponseDtoStatusEnum> get values =>
      _$feature96InvitationReissueResponseDtoStatusEnumValues;
  static Feature96InvitationReissueResponseDtoStatusEnum valueOf(String name) =>
      _$feature96InvitationReissueResponseDtoStatusEnumValueOf(name);
}
