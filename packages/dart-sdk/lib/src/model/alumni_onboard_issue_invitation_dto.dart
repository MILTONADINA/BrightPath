//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_onboard_issue_invitation_dto.g.dart';

/// AlumniOnboardIssueInvitationDto
///
/// Properties:
/// * [intentId] - Client-generated logical mutation id; a replay returns the committed result
/// * [organizationId] - Leaf school (ADR-006) that holds the eligibility
/// * [eligibilityId] - Private eligibility record to invite
/// * [destinationRef] - Reference to an already verified destination (never a raw address)
@BuiltValue()
abstract class AlumniOnboardIssueInvitationDto
    implements
        Built<
          AlumniOnboardIssueInvitationDto,
          AlumniOnboardIssueInvitationDtoBuilder
        > {
  /// Client-generated logical mutation id; a replay returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (ADR-006) that holds the eligibility
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Private eligibility record to invite
  @BuiltValueField(wireName: r'eligibility_id')
  String get eligibilityId;

  /// Reference to an already verified destination (never a raw address)
  @BuiltValueField(wireName: r'destination_ref')
  String get destinationRef;

  AlumniOnboardIssueInvitationDto._();

  factory AlumniOnboardIssueInvitationDto([
    void updates(AlumniOnboardIssueInvitationDtoBuilder b),
  ]) = _$AlumniOnboardIssueInvitationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOnboardIssueInvitationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOnboardIssueInvitationDto> get serializer =>
      _$AlumniOnboardIssueInvitationDtoSerializer();
}

class _$AlumniOnboardIssueInvitationDtoSerializer
    implements PrimitiveSerializer<AlumniOnboardIssueInvitationDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOnboardIssueInvitationDto,
    _$AlumniOnboardIssueInvitationDto,
  ];

  @override
  final String wireName = r'AlumniOnboardIssueInvitationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOnboardIssueInvitationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'eligibility_id';
    yield serializers.serialize(
      object.eligibilityId,
      specifiedType: const FullType(String),
    );
    yield r'destination_ref';
    yield serializers.serialize(
      object.destinationRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOnboardIssueInvitationDto object, {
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
    required AlumniOnboardIssueInvitationDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'eligibility_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.eligibilityId = valueDes;
          break;
        case r'destination_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.destinationRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOnboardIssueInvitationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOnboardIssueInvitationDtoBuilder();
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
