//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'boarding_recipient_authorization_view.g.dart';

/// BoardingRecipientAuthorizationView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [studentId]
/// * [recipientName]
/// * [recipientRelationship]
/// * [recipientUserId]
/// * [intentId]
/// * [intentDigest]
/// * [authorizedBy]
/// * [authorizedAt]
/// * [status]
/// * [disputedBy]
/// * [disputedAt]
@BuiltValue()
abstract class BoardingRecipientAuthorizationView
    implements
        Built<
          BoardingRecipientAuthorizationView,
          BoardingRecipientAuthorizationViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'recipient_name')
  String get recipientName;

  @BuiltValueField(wireName: r'recipient_relationship')
  String get recipientRelationship;

  @BuiltValueField(wireName: r'recipient_user_id')
  String? get recipientUserId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'intent_digest')
  String get intentDigest;

  @BuiltValueField(wireName: r'authorized_by')
  String get authorizedBy;

  @BuiltValueField(wireName: r'authorized_at')
  DateTime get authorizedAt;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'disputed_by')
  String? get disputedBy;

  @BuiltValueField(wireName: r'disputed_at')
  DateTime? get disputedAt;

  BoardingRecipientAuthorizationView._();

  factory BoardingRecipientAuthorizationView([
    void updates(BoardingRecipientAuthorizationViewBuilder b),
  ]) = _$BoardingRecipientAuthorizationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BoardingRecipientAuthorizationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BoardingRecipientAuthorizationView> get serializer =>
      _$BoardingRecipientAuthorizationViewSerializer();
}

class _$BoardingRecipientAuthorizationViewSerializer
    implements PrimitiveSerializer<BoardingRecipientAuthorizationView> {
  @override
  final Iterable<Type> types = const [
    BoardingRecipientAuthorizationView,
    _$BoardingRecipientAuthorizationView,
  ];

  @override
  final String wireName = r'BoardingRecipientAuthorizationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BoardingRecipientAuthorizationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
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
    yield r'recipient_user_id';
    yield object.recipientUserId == null
        ? null
        : serializers.serialize(
            object.recipientUserId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'intent_digest';
    yield serializers.serialize(
      object.intentDigest,
      specifiedType: const FullType(String),
    );
    yield r'authorized_by';
    yield serializers.serialize(
      object.authorizedBy,
      specifiedType: const FullType(String),
    );
    yield r'authorized_at';
    yield serializers.serialize(
      object.authorizedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'disputed_by';
    yield object.disputedBy == null
        ? null
        : serializers.serialize(
            object.disputedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'disputed_at';
    yield object.disputedAt == null
        ? null
        : serializers.serialize(
            object.disputedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    BoardingRecipientAuthorizationView object, {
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
    required BoardingRecipientAuthorizationViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.recipientUserId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'intent_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentDigest = valueDes;
          break;
        case r'authorized_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorizedBy = valueDes;
          break;
        case r'authorized_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.authorizedAt = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'disputed_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.disputedBy = valueDes;
          break;
        case r'disputed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.disputedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BoardingRecipientAuthorizationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BoardingRecipientAuthorizationViewBuilder();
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
