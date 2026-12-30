//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_recovery_link_issued_dto.g.dart';

/// IdentityRecoveryLinkIssuedDto
///
/// Properties:
/// * [userId]
/// * [recoveryLink] - One-time password-reset link for the account. Returned once, to the authenticated administrator only, on the first call of an intent; never stored, logged or cached.
/// * [linkShown] - True when this response carries the link; false on a replay of the intent
@BuiltValue()
abstract class IdentityRecoveryLinkIssuedDto
    implements
        Built<IdentityRecoveryLinkIssuedDto,
            IdentityRecoveryLinkIssuedDtoBuilder> {
  @BuiltValueField(wireName: r'user_id')
  String get userId;

  /// One-time password-reset link for the account. Returned once, to the authenticated administrator only, on the first call of an intent; never stored, logged or cached.
  @BuiltValueField(wireName: r'recovery_link')
  String? get recoveryLink;

  /// True when this response carries the link; false on a replay of the intent
  @BuiltValueField(wireName: r'link_shown')
  bool get linkShown;

  IdentityRecoveryLinkIssuedDto._();

  factory IdentityRecoveryLinkIssuedDto(
          [void updates(IdentityRecoveryLinkIssuedDtoBuilder b)]) =
      _$IdentityRecoveryLinkIssuedDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityRecoveryLinkIssuedDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityRecoveryLinkIssuedDto> get serializer =>
      _$IdentityRecoveryLinkIssuedDtoSerializer();
}

class _$IdentityRecoveryLinkIssuedDtoSerializer
    implements PrimitiveSerializer<IdentityRecoveryLinkIssuedDto> {
  @override
  final Iterable<Type> types = const [
    IdentityRecoveryLinkIssuedDto,
    _$IdentityRecoveryLinkIssuedDto
  ];

  @override
  final String wireName = r'IdentityRecoveryLinkIssuedDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityRecoveryLinkIssuedDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'user_id';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    if (object.recoveryLink != null) {
      yield r'recovery_link';
      yield serializers.serialize(
        object.recoveryLink,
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
    IdentityRecoveryLinkIssuedDto object, {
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
    required IdentityRecoveryLinkIssuedDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'user_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.userId = valueDes;
          break;
        case r'recovery_link':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recoveryLink = valueDes;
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
  IdentityRecoveryLinkIssuedDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityRecoveryLinkIssuedDtoBuilder();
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
