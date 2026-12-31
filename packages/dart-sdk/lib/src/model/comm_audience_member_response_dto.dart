//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_audience_member_response_dto.g.dart';

/// CommAudienceMemberResponseDto
///
/// Properties:
/// * [recipientRelationshipId]
@BuiltValue()
abstract class CommAudienceMemberResponseDto
    implements
        Built<CommAudienceMemberResponseDto,
            CommAudienceMemberResponseDtoBuilder> {
  @BuiltValueField(wireName: r'recipient_relationship_id')
  String get recipientRelationshipId;

  CommAudienceMemberResponseDto._();

  factory CommAudienceMemberResponseDto(
          [void updates(CommAudienceMemberResponseDtoBuilder b)]) =
      _$CommAudienceMemberResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommAudienceMemberResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommAudienceMemberResponseDto> get serializer =>
      _$CommAudienceMemberResponseDtoSerializer();
}

class _$CommAudienceMemberResponseDtoSerializer
    implements PrimitiveSerializer<CommAudienceMemberResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommAudienceMemberResponseDto,
    _$CommAudienceMemberResponseDto
  ];

  @override
  final String wireName = r'CommAudienceMemberResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommAudienceMemberResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'recipient_relationship_id';
    yield serializers.serialize(
      object.recipientRelationshipId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommAudienceMemberResponseDto object, {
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
    required CommAudienceMemberResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'recipient_relationship_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recipientRelationshipId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommAudienceMemberResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommAudienceMemberResponseDtoBuilder();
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
