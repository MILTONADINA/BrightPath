//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_invitation_revoke_response_dto.g.dart';

/// Feature96InvitationRevokeResponseDto
///
/// Properties:
/// * [invitationId]
/// * [status]
/// * [version] - Invitation version after revocation
@BuiltValue()
abstract class Feature96InvitationRevokeResponseDto
    implements
        Built<
          Feature96InvitationRevokeResponseDto,
          Feature96InvitationRevokeResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'invitation_id')
  String get invitationId;

  @BuiltValueField(wireName: r'status')
  Feature96InvitationRevokeResponseDtoStatusEnum get status;
  // enum statusEnum {  revoked,  };

  /// Invitation version after revocation
  @BuiltValueField(wireName: r'version')
  String get version;

  Feature96InvitationRevokeResponseDto._();

  factory Feature96InvitationRevokeResponseDto([
    void updates(Feature96InvitationRevokeResponseDtoBuilder b),
  ]) = _$Feature96InvitationRevokeResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96InvitationRevokeResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96InvitationRevokeResponseDto> get serializer =>
      _$Feature96InvitationRevokeResponseDtoSerializer();
}

class _$Feature96InvitationRevokeResponseDtoSerializer
    implements PrimitiveSerializer<Feature96InvitationRevokeResponseDto> {
  @override
  final Iterable<Type> types = const [
    Feature96InvitationRevokeResponseDto,
    _$Feature96InvitationRevokeResponseDto,
  ];

  @override
  final String wireName = r'Feature96InvitationRevokeResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96InvitationRevokeResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invitation_id';
    yield serializers.serialize(
      object.invitationId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        Feature96InvitationRevokeResponseDtoStatusEnum,
      ),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature96InvitationRevokeResponseDto object, {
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
    required Feature96InvitationRevokeResponseDtoBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      Feature96InvitationRevokeResponseDtoStatusEnum,
                    ),
                  )
                  as Feature96InvitationRevokeResponseDtoStatusEnum;
          result.status = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Feature96InvitationRevokeResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96InvitationRevokeResponseDtoBuilder();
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

class Feature96InvitationRevokeResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'revoked')
  static const Feature96InvitationRevokeResponseDtoStatusEnum revoked =
      _$feature96InvitationRevokeResponseDtoStatusEnum_revoked;

  static Serializer<Feature96InvitationRevokeResponseDtoStatusEnum>
  get serializer => _$feature96InvitationRevokeResponseDtoStatusEnumSerializer;

  const Feature96InvitationRevokeResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<Feature96InvitationRevokeResponseDtoStatusEnum> get values =>
      _$feature96InvitationRevokeResponseDtoStatusEnumValues;
  static Feature96InvitationRevokeResponseDtoStatusEnum valueOf(String name) =>
      _$feature96InvitationRevokeResponseDtoStatusEnumValueOf(name);
}
