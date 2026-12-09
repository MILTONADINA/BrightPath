//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'dispute_recipient_authorization_dto.g.dart';

/// DisputeRecipientAuthorizationDto
///
/// Properties:
/// * [intentId] - Client-generated idempotency key for this dispute
/// * [reason] - Why the recipient authority is disputed
@BuiltValue()
abstract class DisputeRecipientAuthorizationDto
    implements
        Built<
          DisputeRecipientAuthorizationDto,
          DisputeRecipientAuthorizationDtoBuilder
        > {
  /// Client-generated idempotency key for this dispute
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Why the recipient authority is disputed
  @BuiltValueField(wireName: r'reason')
  String get reason;

  DisputeRecipientAuthorizationDto._();

  factory DisputeRecipientAuthorizationDto([
    void updates(DisputeRecipientAuthorizationDtoBuilder b),
  ]) = _$DisputeRecipientAuthorizationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DisputeRecipientAuthorizationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DisputeRecipientAuthorizationDto> get serializer =>
      _$DisputeRecipientAuthorizationDtoSerializer();
}

class _$DisputeRecipientAuthorizationDtoSerializer
    implements PrimitiveSerializer<DisputeRecipientAuthorizationDto> {
  @override
  final Iterable<Type> types = const [
    DisputeRecipientAuthorizationDto,
    _$DisputeRecipientAuthorizationDto,
  ];

  @override
  final String wireName = r'DisputeRecipientAuthorizationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DisputeRecipientAuthorizationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DisputeRecipientAuthorizationDto object, {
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
    required DisputeRecipientAuthorizationDtoBuilder result,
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DisputeRecipientAuthorizationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DisputeRecipientAuthorizationDtoBuilder();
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
