//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_message_direct_send_dto.g.dart';

/// RecordBoundariesMessageDirectSendDto
///
/// Properties:
/// * [intentId] - Client intent id. A retry with the same intent and body resumes the same accepted message; a different body is refused.
/// * [body]
/// * [attachmentFileIds] - Ids of accepted (confirmed) chat-attachment file objects; URLs are not accepted
/// * [organizationId] - The school leaf the relationship belongs to (verified server-side)
/// * [recipientUserId] - The other party. Accepted only when a current school relationship links the two parties.
@BuiltValue()
abstract class RecordBoundariesMessageDirectSendDto
    implements
        Built<
          RecordBoundariesMessageDirectSendDto,
          RecordBoundariesMessageDirectSendDtoBuilder
        > {
  /// Client intent id. A retry with the same intent and body resumes the same accepted message; a different body is refused.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'body')
  String get body;

  /// Ids of accepted (confirmed) chat-attachment file objects; URLs are not accepted
  @BuiltValueField(wireName: r'attachment_file_ids')
  BuiltList<String>? get attachmentFileIds;

  /// The school leaf the relationship belongs to (verified server-side)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// The other party. Accepted only when a current school relationship links the two parties.
  @BuiltValueField(wireName: r'recipient_user_id')
  String get recipientUserId;

  RecordBoundariesMessageDirectSendDto._();

  factory RecordBoundariesMessageDirectSendDto([
    void updates(RecordBoundariesMessageDirectSendDtoBuilder b),
  ]) = _$RecordBoundariesMessageDirectSendDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesMessageDirectSendDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesMessageDirectSendDto> get serializer =>
      _$RecordBoundariesMessageDirectSendDtoSerializer();
}

class _$RecordBoundariesMessageDirectSendDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesMessageDirectSendDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesMessageDirectSendDto,
    _$RecordBoundariesMessageDirectSendDto,
  ];

  @override
  final String wireName = r'RecordBoundariesMessageDirectSendDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesMessageDirectSendDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
    if (object.attachmentFileIds != null) {
      yield r'attachment_file_ids';
      yield serializers.serialize(
        object.attachmentFileIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'recipient_user_id';
    yield serializers.serialize(
      object.recipientUserId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesMessageDirectSendDto object, {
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
    required RecordBoundariesMessageDirectSendDtoBuilder result,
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
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
          break;
        case r'attachment_file_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.attachmentFileIds.replace(valueDes);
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
  RecordBoundariesMessageDirectSendDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesMessageDirectSendDtoBuilder();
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
