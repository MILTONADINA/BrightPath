//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_recipient_authorization_dto.g.dart';

/// CreateRecipientAuthorizationDto
///
/// Properties:
/// * [intentId] - Client-generated idempotency key for this authorization
/// * [studentId] - Learner whose custody may be handed over
/// * [recipientName] - Full name of the authorized recipient
/// * [recipientRelationship] - Relationship of the recipient to the learner
/// * [recipientUserId] - Platform user of the recipient, when one exists; used for separation of duties
@BuiltValue()
abstract class CreateRecipientAuthorizationDto
    implements
        Built<
          CreateRecipientAuthorizationDto,
          CreateRecipientAuthorizationDtoBuilder
        > {
  /// Client-generated idempotency key for this authorization
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Learner whose custody may be handed over
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Full name of the authorized recipient
  @BuiltValueField(wireName: r'recipient_name')
  String get recipientName;

  /// Relationship of the recipient to the learner
  @BuiltValueField(wireName: r'recipient_relationship')
  String get recipientRelationship;

  /// Platform user of the recipient, when one exists; used for separation of duties
  @BuiltValueField(wireName: r'recipient_user_id')
  String? get recipientUserId;

  CreateRecipientAuthorizationDto._();

  factory CreateRecipientAuthorizationDto([
    void updates(CreateRecipientAuthorizationDtoBuilder b),
  ]) = _$CreateRecipientAuthorizationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateRecipientAuthorizationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateRecipientAuthorizationDto> get serializer =>
      _$CreateRecipientAuthorizationDtoSerializer();
}

class _$CreateRecipientAuthorizationDtoSerializer
    implements PrimitiveSerializer<CreateRecipientAuthorizationDto> {
  @override
  final Iterable<Type> types = const [
    CreateRecipientAuthorizationDto,
    _$CreateRecipientAuthorizationDto,
  ];

  @override
  final String wireName = r'CreateRecipientAuthorizationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateRecipientAuthorizationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'recipient_name';
    yield serializers.serialize(
      object.recipientName,
      specifiedType: const FullType(String),
    );
    yield r'recipient_relationship';
    yield serializers.serialize(
      object.recipientRelationship,
      specifiedType: const FullType(String),
    );
    if (object.recipientUserId != null) {
      yield r'recipient_user_id';
      yield serializers.serialize(
        object.recipientUserId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateRecipientAuthorizationDto object, {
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
    required CreateRecipientAuthorizationDtoBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'recipient_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientName = valueDes;
          break;
        case r'recipient_relationship':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientRelationship = valueDes;
          break;
        case r'recipient_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientUserId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateRecipientAuthorizationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateRecipientAuthorizationDtoBuilder();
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
