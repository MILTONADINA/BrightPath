//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_invitation_issued_with_link_dto.g.dart';

/// IdentityInvitationIssuedWithLinkDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [expiresAt]
/// * [version]
/// * [setupLink] - One-time invitation link (token in the URL fragment). Returned once, to the issuer, on first issue only; never stored, logged or replayed.
/// * [linkShown] - True when this response carries the link; false on replay or when no portal origin is configured
@BuiltValue()
abstract class IdentityInvitationIssuedWithLinkDto
    implements
        Built<IdentityInvitationIssuedWithLinkDto,
            IdentityInvitationIssuedWithLinkDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'expires_at')
  String get expiresAt;

  @BuiltValueField(wireName: r'version')
  num get version;

  /// One-time invitation link (token in the URL fragment). Returned once, to the issuer, on first issue only; never stored, logged or replayed.
  @BuiltValueField(wireName: r'setup_link')
  String? get setupLink;

  /// True when this response carries the link; false on replay or when no portal origin is configured
  @BuiltValueField(wireName: r'link_shown')
  bool get linkShown;

  IdentityInvitationIssuedWithLinkDto._();

  factory IdentityInvitationIssuedWithLinkDto(
          [void updates(IdentityInvitationIssuedWithLinkDtoBuilder b)]) =
      _$IdentityInvitationIssuedWithLinkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityInvitationIssuedWithLinkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityInvitationIssuedWithLinkDto> get serializer =>
      _$IdentityInvitationIssuedWithLinkDtoSerializer();
}

class _$IdentityInvitationIssuedWithLinkDtoSerializer
    implements PrimitiveSerializer<IdentityInvitationIssuedWithLinkDto> {
  @override
  final Iterable<Type> types = const [
    IdentityInvitationIssuedWithLinkDto,
    _$IdentityInvitationIssuedWithLinkDto
  ];

  @override
  final String wireName = r'IdentityInvitationIssuedWithLinkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityInvitationIssuedWithLinkDto object, {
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
    if (object.setupLink != null) {
      yield r'setup_link';
      yield serializers.serialize(
        object.setupLink,
        specifiedType: const FullType(String),
      );
    }
    yield r'link_shown';
    yield serializers.serialize(
      object.linkShown,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityInvitationIssuedWithLinkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required IdentityInvitationIssuedWithLinkDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.state = valueDes;
          break;
        case r'expires_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.expiresAt = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'setup_link':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.setupLink = valueDes;
          break;
        case r'link_shown':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.linkShown = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityInvitationIssuedWithLinkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityInvitationIssuedWithLinkDtoBuilder();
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
