//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/invitation_lookup_error_response_dto.dart';
import 'package:brightpath_api/src/model/invitation_preview_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';
import 'package:one_of/one_of.dart';

part 'onboarding_invitations_controller_get_invitation_by_token200_response_data.g.dart';

/// OnboardingInvitationsControllerGetInvitationByToken200ResponseData
///
/// Properties:
/// * [username]
/// * [displayName]
/// * [email]
/// * [role]
/// * [status]
/// * [expiresAt]
/// * [error]
@BuiltValue()
abstract class OnboardingInvitationsControllerGetInvitationByToken200ResponseData
    implements
        Built<
          OnboardingInvitationsControllerGetInvitationByToken200ResponseData,
          OnboardingInvitationsControllerGetInvitationByToken200ResponseDataBuilder
        > {
  /// One Of [InvitationLookupErrorResponseDto], [InvitationPreviewResponseDto]
  OneOf get oneOf;

  OnboardingInvitationsControllerGetInvitationByToken200ResponseData._();

  factory OnboardingInvitationsControllerGetInvitationByToken200ResponseData([
    void updates(
      OnboardingInvitationsControllerGetInvitationByToken200ResponseDataBuilder
      b,
    ),
  ]) = _$OnboardingInvitationsControllerGetInvitationByToken200ResponseData;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    OnboardingInvitationsControllerGetInvitationByToken200ResponseDataBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    OnboardingInvitationsControllerGetInvitationByToken200ResponseData
  >
  get serializer =>
      _$OnboardingInvitationsControllerGetInvitationByToken200ResponseDataSerializer();
}

class _$OnboardingInvitationsControllerGetInvitationByToken200ResponseDataSerializer
    implements
        PrimitiveSerializer<
          OnboardingInvitationsControllerGetInvitationByToken200ResponseData
        > {
  @override
  final Iterable<Type> types = const [
    OnboardingInvitationsControllerGetInvitationByToken200ResponseData,
    _$OnboardingInvitationsControllerGetInvitationByToken200ResponseData,
  ];

  @override
  final String wireName =
      r'OnboardingInvitationsControllerGetInvitationByToken200ResponseData';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OnboardingInvitationsControllerGetInvitationByToken200ResponseData object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {}

  @override
  Object serialize(
    Serializers serializers,
    OnboardingInvitationsControllerGetInvitationByToken200ResponseData object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final oneOf = object.oneOf;
    return serializers.serialize(
      oneOf.value,
      specifiedType: FullType(oneOf.valueType),
    )!;
  }

  @override
  OnboardingInvitationsControllerGetInvitationByToken200ResponseData
  deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        OnboardingInvitationsControllerGetInvitationByToken200ResponseDataBuilder();
    Object? oneOfDataSrc;
    final targetType = const FullType(OneOf, [
      FullType(InvitationPreviewResponseDto),
      FullType(InvitationLookupErrorResponseDto),
    ]);
    oneOfDataSrc = serialized;
    result.oneOf =
        serializers.deserialize(oneOfDataSrc, specifiedType: targetType)
            as OneOf;
    return result.build();
  }
}
