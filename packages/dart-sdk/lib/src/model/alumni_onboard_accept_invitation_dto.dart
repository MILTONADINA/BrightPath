//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_onboard_accept_invitation_dto.g.dart';

/// AlumniOnboardAcceptInvitationDto
///
/// Properties:
/// * [intentId] - Client-generated logical mutation id; a replay returns the committed result
/// * [invitationSecret] - Single-use invitation secret delivered to the verified destination
/// * [ceremonyEvidenceRef] - Reference to the completed profile-approved identity ceremony
@BuiltValue()
abstract class AlumniOnboardAcceptInvitationDto
    implements
        Built<
          AlumniOnboardAcceptInvitationDto,
          AlumniOnboardAcceptInvitationDtoBuilder
        > {
  /// Client-generated logical mutation id; a replay returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Single-use invitation secret delivered to the verified destination
  @BuiltValueField(wireName: r'invitation_secret')
  String get invitationSecret;

  /// Reference to the completed profile-approved identity ceremony
  @BuiltValueField(wireName: r'ceremony_evidence_ref')
  String get ceremonyEvidenceRef;

  AlumniOnboardAcceptInvitationDto._();

  factory AlumniOnboardAcceptInvitationDto([
    void updates(AlumniOnboardAcceptInvitationDtoBuilder b),
  ]) = _$AlumniOnboardAcceptInvitationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOnboardAcceptInvitationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOnboardAcceptInvitationDto> get serializer =>
      _$AlumniOnboardAcceptInvitationDtoSerializer();
}

class _$AlumniOnboardAcceptInvitationDtoSerializer
    implements PrimitiveSerializer<AlumniOnboardAcceptInvitationDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOnboardAcceptInvitationDto,
    _$AlumniOnboardAcceptInvitationDto,
  ];

  @override
  final String wireName = r'AlumniOnboardAcceptInvitationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOnboardAcceptInvitationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'invitation_secret';
    yield serializers.serialize(
      object.invitationSecret,
      specifiedType: const FullType(String),
    );
    yield r'ceremony_evidence_ref';
    yield serializers.serialize(
      object.ceremonyEvidenceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOnboardAcceptInvitationDto object, {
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
    required AlumniOnboardAcceptInvitationDtoBuilder result,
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
        case r'invitation_secret':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invitationSecret = valueDes;
          break;
        case r'ceremony_evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ceremonyEvidenceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOnboardAcceptInvitationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOnboardAcceptInvitationDtoBuilder();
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
