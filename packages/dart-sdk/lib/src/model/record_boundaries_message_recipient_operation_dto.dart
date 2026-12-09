//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_message_recipient_operation_dto.g.dart';

/// RecordBoundariesMessageRecipientOperationDto
///
/// Properties:
/// * [id]
/// * [recipientUserId]
/// * [channel]
/// * [authorizationOutcome]
/// * [dispatchState]
/// * [withheldReason]
/// * [dispatchedAt]
/// * [providerState]
/// * [readState]
/// * [readAt]
@BuiltValue()
abstract class RecordBoundariesMessageRecipientOperationDto
    implements
        Built<
          RecordBoundariesMessageRecipientOperationDto,
          RecordBoundariesMessageRecipientOperationDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'recipient_user_id')
  String get recipientUserId;

  @BuiltValueField(wireName: r'channel')
  RecordBoundariesMessageRecipientOperationDtoChannelEnum get channel;
  // enum channelEnum {  in_app,  };

  @BuiltValueField(wireName: r'authorization_outcome')
  RecordBoundariesMessageRecipientOperationDtoAuthorizationOutcomeEnum
  get authorizationOutcome;
  // enum authorizationOutcomeEnum {  authorized,  };

  @BuiltValueField(wireName: r'dispatch_state')
  RecordBoundariesMessageRecipientOperationDtoDispatchStateEnum
  get dispatchState;
  // enum dispatchStateEnum {  pending,  claimed,  dispatched,  withheld,  };

  @BuiltValueField(wireName: r'withheld_reason')
  RecordBoundariesMessageRecipientOperationDtoWithheldReasonEnum?
  get withheldReason;
  // enum withheldReasonEnum {  relationship_revoked,  sender_authority_revoked,  };

  @BuiltValueField(wireName: r'dispatched_at')
  DateTime? get dispatchedAt;

  @BuiltValueField(wireName: r'provider_state')
  RecordBoundariesMessageRecipientOperationDtoProviderStateEnum
  get providerState;
  // enum providerStateEnum {  not_requested,  accepted,  delivered,  failed,  indeterminate,  };

  @BuiltValueField(wireName: r'read_state')
  RecordBoundariesMessageRecipientOperationDtoReadStateEnum get readState;
  // enum readStateEnum {  unread,  read,  };

  @BuiltValueField(wireName: r'read_at')
  DateTime? get readAt;

  RecordBoundariesMessageRecipientOperationDto._();

  factory RecordBoundariesMessageRecipientOperationDto([
    void updates(RecordBoundariesMessageRecipientOperationDtoBuilder b),
  ]) = _$RecordBoundariesMessageRecipientOperationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RecordBoundariesMessageRecipientOperationDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesMessageRecipientOperationDto>
  get serializer => _$RecordBoundariesMessageRecipientOperationDtoSerializer();
}

class _$RecordBoundariesMessageRecipientOperationDtoSerializer
    implements
        PrimitiveSerializer<RecordBoundariesMessageRecipientOperationDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesMessageRecipientOperationDto,
    _$RecordBoundariesMessageRecipientOperationDto,
  ];

  @override
  final String wireName = r'RecordBoundariesMessageRecipientOperationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesMessageRecipientOperationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'recipient_user_id';
    yield serializers.serialize(
      object.recipientUserId,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(
        RecordBoundariesMessageRecipientOperationDtoChannelEnum,
      ),
    );
    yield r'authorization_outcome';
    yield serializers.serialize(
      object.authorizationOutcome,
      specifiedType: const FullType(
        RecordBoundariesMessageRecipientOperationDtoAuthorizationOutcomeEnum,
      ),
    );
    yield r'dispatch_state';
    yield serializers.serialize(
      object.dispatchState,
      specifiedType: const FullType(
        RecordBoundariesMessageRecipientOperationDtoDispatchStateEnum,
      ),
    );
    yield r'withheld_reason';
    yield object.withheldReason == null
        ? null
        : serializers.serialize(
            object.withheldReason,
            specifiedType: const FullType.nullable(
              RecordBoundariesMessageRecipientOperationDtoWithheldReasonEnum,
            ),
          );
    yield r'dispatched_at';
    yield object.dispatchedAt == null
        ? null
        : serializers.serialize(
            object.dispatchedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'provider_state';
    yield serializers.serialize(
      object.providerState,
      specifiedType: const FullType(
        RecordBoundariesMessageRecipientOperationDtoProviderStateEnum,
      ),
    );
    yield r'read_state';
    yield serializers.serialize(
      object.readState,
      specifiedType: const FullType(
        RecordBoundariesMessageRecipientOperationDtoReadStateEnum,
      ),
    );
    yield r'read_at';
    yield object.readAt == null
        ? null
        : serializers.serialize(
            object.readAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesMessageRecipientOperationDto object, {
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
    required RecordBoundariesMessageRecipientOperationDtoBuilder result,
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
        case r'recipient_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientUserId = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesMessageRecipientOperationDtoChannelEnum,
                    ),
                  )
                  as RecordBoundariesMessageRecipientOperationDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'authorization_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesMessageRecipientOperationDtoAuthorizationOutcomeEnum,
                    ),
                  )
                  as RecordBoundariesMessageRecipientOperationDtoAuthorizationOutcomeEnum;
          result.authorizationOutcome = valueDes;
          break;
        case r'dispatch_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesMessageRecipientOperationDtoDispatchStateEnum,
                    ),
                  )
                  as RecordBoundariesMessageRecipientOperationDtoDispatchStateEnum;
          result.dispatchState = valueDes;
          break;
        case r'withheld_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      RecordBoundariesMessageRecipientOperationDtoWithheldReasonEnum,
                    ),
                  )
                  as RecordBoundariesMessageRecipientOperationDtoWithheldReasonEnum?;
          if (valueDes == null) continue;
          result.withheldReason = valueDes;
          break;
        case r'dispatched_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.dispatchedAt = valueDes;
          break;
        case r'provider_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesMessageRecipientOperationDtoProviderStateEnum,
                    ),
                  )
                  as RecordBoundariesMessageRecipientOperationDtoProviderStateEnum;
          result.providerState = valueDes;
          break;
        case r'read_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesMessageRecipientOperationDtoReadStateEnum,
                    ),
                  )
                  as RecordBoundariesMessageRecipientOperationDtoReadStateEnum;
          result.readState = valueDes;
          break;
        case r'read_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.readAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesMessageRecipientOperationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesMessageRecipientOperationDtoBuilder();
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

class RecordBoundariesMessageRecipientOperationDtoChannelEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'in_app')
  static const RecordBoundariesMessageRecipientOperationDtoChannelEnum inApp =
      _$recordBoundariesMessageRecipientOperationDtoChannelEnum_inApp;

  static Serializer<RecordBoundariesMessageRecipientOperationDtoChannelEnum>
  get serializer =>
      _$recordBoundariesMessageRecipientOperationDtoChannelEnumSerializer;

  const RecordBoundariesMessageRecipientOperationDtoChannelEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesMessageRecipientOperationDtoChannelEnum>
  get values => _$recordBoundariesMessageRecipientOperationDtoChannelEnumValues;
  static RecordBoundariesMessageRecipientOperationDtoChannelEnum valueOf(
    String name,
  ) => _$recordBoundariesMessageRecipientOperationDtoChannelEnumValueOf(name);
}

class RecordBoundariesMessageRecipientOperationDtoAuthorizationOutcomeEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'authorized')
  static const RecordBoundariesMessageRecipientOperationDtoAuthorizationOutcomeEnum
  authorized =
      _$recordBoundariesMessageRecipientOperationDtoAuthorizationOutcomeEnum_authorized;

  static Serializer<
    RecordBoundariesMessageRecipientOperationDtoAuthorizationOutcomeEnum
  >
  get serializer =>
      _$recordBoundariesMessageRecipientOperationDtoAuthorizationOutcomeEnumSerializer;

  const RecordBoundariesMessageRecipientOperationDtoAuthorizationOutcomeEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    RecordBoundariesMessageRecipientOperationDtoAuthorizationOutcomeEnum
  >
  get values =>
      _$recordBoundariesMessageRecipientOperationDtoAuthorizationOutcomeEnumValues;
  static RecordBoundariesMessageRecipientOperationDtoAuthorizationOutcomeEnum
  valueOf(String name) =>
      _$recordBoundariesMessageRecipientOperationDtoAuthorizationOutcomeEnumValueOf(
        name,
      );
}

class RecordBoundariesMessageRecipientOperationDtoDispatchStateEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending')
  static const RecordBoundariesMessageRecipientOperationDtoDispatchStateEnum
  pending =
      _$recordBoundariesMessageRecipientOperationDtoDispatchStateEnum_pending;
  @BuiltValueEnumConst(wireName: r'claimed')
  static const RecordBoundariesMessageRecipientOperationDtoDispatchStateEnum
  claimed =
      _$recordBoundariesMessageRecipientOperationDtoDispatchStateEnum_claimed;
  @BuiltValueEnumConst(wireName: r'dispatched')
  static const RecordBoundariesMessageRecipientOperationDtoDispatchStateEnum
  dispatched =
      _$recordBoundariesMessageRecipientOperationDtoDispatchStateEnum_dispatched;
  @BuiltValueEnumConst(wireName: r'withheld')
  static const RecordBoundariesMessageRecipientOperationDtoDispatchStateEnum
  withheld =
      _$recordBoundariesMessageRecipientOperationDtoDispatchStateEnum_withheld;

  static Serializer<
    RecordBoundariesMessageRecipientOperationDtoDispatchStateEnum
  >
  get serializer =>
      _$recordBoundariesMessageRecipientOperationDtoDispatchStateEnumSerializer;

  const RecordBoundariesMessageRecipientOperationDtoDispatchStateEnum._(
    String name,
  ) : super(name);

  static BuiltSet<RecordBoundariesMessageRecipientOperationDtoDispatchStateEnum>
  get values =>
      _$recordBoundariesMessageRecipientOperationDtoDispatchStateEnumValues;
  static RecordBoundariesMessageRecipientOperationDtoDispatchStateEnum valueOf(
    String name,
  ) => _$recordBoundariesMessageRecipientOperationDtoDispatchStateEnumValueOf(
    name,
  );
}

class RecordBoundariesMessageRecipientOperationDtoWithheldReasonEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'relationship_revoked')
  static const RecordBoundariesMessageRecipientOperationDtoWithheldReasonEnum
  relationshipRevoked =
      _$recordBoundariesMessageRecipientOperationDtoWithheldReasonEnum_relationshipRevoked;
  @BuiltValueEnumConst(wireName: r'sender_authority_revoked')
  static const RecordBoundariesMessageRecipientOperationDtoWithheldReasonEnum
  senderAuthorityRevoked =
      _$recordBoundariesMessageRecipientOperationDtoWithheldReasonEnum_senderAuthorityRevoked;

  static Serializer<
    RecordBoundariesMessageRecipientOperationDtoWithheldReasonEnum
  >
  get serializer =>
      _$recordBoundariesMessageRecipientOperationDtoWithheldReasonEnumSerializer;

  const RecordBoundariesMessageRecipientOperationDtoWithheldReasonEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    RecordBoundariesMessageRecipientOperationDtoWithheldReasonEnum
  >
  get values =>
      _$recordBoundariesMessageRecipientOperationDtoWithheldReasonEnumValues;
  static RecordBoundariesMessageRecipientOperationDtoWithheldReasonEnum valueOf(
    String name,
  ) => _$recordBoundariesMessageRecipientOperationDtoWithheldReasonEnumValueOf(
    name,
  );
}

class RecordBoundariesMessageRecipientOperationDtoProviderStateEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'not_requested')
  static const RecordBoundariesMessageRecipientOperationDtoProviderStateEnum
  notRequested =
      _$recordBoundariesMessageRecipientOperationDtoProviderStateEnum_notRequested;
  @BuiltValueEnumConst(wireName: r'accepted')
  static const RecordBoundariesMessageRecipientOperationDtoProviderStateEnum
  accepted =
      _$recordBoundariesMessageRecipientOperationDtoProviderStateEnum_accepted;
  @BuiltValueEnumConst(wireName: r'delivered')
  static const RecordBoundariesMessageRecipientOperationDtoProviderStateEnum
  delivered =
      _$recordBoundariesMessageRecipientOperationDtoProviderStateEnum_delivered;
  @BuiltValueEnumConst(wireName: r'failed')
  static const RecordBoundariesMessageRecipientOperationDtoProviderStateEnum
  failed =
      _$recordBoundariesMessageRecipientOperationDtoProviderStateEnum_failed;
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const RecordBoundariesMessageRecipientOperationDtoProviderStateEnum
  indeterminate =
      _$recordBoundariesMessageRecipientOperationDtoProviderStateEnum_indeterminate;

  static Serializer<
    RecordBoundariesMessageRecipientOperationDtoProviderStateEnum
  >
  get serializer =>
      _$recordBoundariesMessageRecipientOperationDtoProviderStateEnumSerializer;

  const RecordBoundariesMessageRecipientOperationDtoProviderStateEnum._(
    String name,
  ) : super(name);

  static BuiltSet<RecordBoundariesMessageRecipientOperationDtoProviderStateEnum>
  get values =>
      _$recordBoundariesMessageRecipientOperationDtoProviderStateEnumValues;
  static RecordBoundariesMessageRecipientOperationDtoProviderStateEnum valueOf(
    String name,
  ) => _$recordBoundariesMessageRecipientOperationDtoProviderStateEnumValueOf(
    name,
  );
}

class RecordBoundariesMessageRecipientOperationDtoReadStateEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'unread')
  static const RecordBoundariesMessageRecipientOperationDtoReadStateEnum
  unread = _$recordBoundariesMessageRecipientOperationDtoReadStateEnum_unread;
  @BuiltValueEnumConst(wireName: r'read')
  static const RecordBoundariesMessageRecipientOperationDtoReadStateEnum read =
      _$recordBoundariesMessageRecipientOperationDtoReadStateEnum_read;

  static Serializer<RecordBoundariesMessageRecipientOperationDtoReadStateEnum>
  get serializer =>
      _$recordBoundariesMessageRecipientOperationDtoReadStateEnumSerializer;

  const RecordBoundariesMessageRecipientOperationDtoReadStateEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesMessageRecipientOperationDtoReadStateEnum>
  get values =>
      _$recordBoundariesMessageRecipientOperationDtoReadStateEnumValues;
  static RecordBoundariesMessageRecipientOperationDtoReadStateEnum valueOf(
    String name,
  ) => _$recordBoundariesMessageRecipientOperationDtoReadStateEnumValueOf(name);
}
