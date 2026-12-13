//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_invitation_reissue_dto.g.dart';

/// IdentityInvitationReissueDto
///
/// Properties:
/// * [intentId]
/// * [expectedVersion]
@BuiltValue()
abstract class IdentityInvitationReissueDto
    implements
        Built<IdentityInvitationReissueDto,
            IdentityInvitationReissueDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  IdentityInvitationReissueDto._();

  factory IdentityInvitationReissueDto(
          [void updates(IdentityInvitationReissueDtoBuilder b)]) =
      _$IdentityInvitationReissueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityInvitationReissueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityInvitationReissueDto> get serializer =>
      _$IdentityInvitationReissueDtoSerializer();
}

class _$IdentityInvitationReissueDtoSerializer
    implements PrimitiveSerializer<IdentityInvitationReissueDto> {
  @override
  final Iterable<Type> types = const [
    IdentityInvitationReissueDto,
    _$IdentityInvitationReissueDto
  ];

  @override
  final String wireName = r'IdentityInvitationReissueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityInvitationReissueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityInvitationReissueDto object, {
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
    required IdentityInvitationReissueDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdentityInvitationReissueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityInvitationReissueDtoBuilder();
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
