//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_message_group_send_dto.g.dart';

/// RecordBoundariesMessageGroupSendDto
///
/// Properties:
/// * [intentId] - Client intent id. A retry with the same intent and body resumes the same accepted message; a different body is refused.
/// * [body]
/// * [attachmentFileIds] - Ids of accepted (confirmed) chat-attachment file objects; URLs are not accepted
/// * [groupId] - The explicitly managed group
@BuiltValue()
abstract class RecordBoundariesMessageGroupSendDto
    implements
        Built<
          RecordBoundariesMessageGroupSendDto,
          RecordBoundariesMessageGroupSendDtoBuilder
        > {
  /// Client intent id. A retry with the same intent and body resumes the same accepted message; a different body is refused.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'body')
  String get body;

  /// Ids of accepted (confirmed) chat-attachment file objects; URLs are not accepted
  @BuiltValueField(wireName: r'attachment_file_ids')
  BuiltList<String>? get attachmentFileIds;

  /// The explicitly managed group
  @BuiltValueField(wireName: r'group_id')
  String get groupId;

  RecordBoundariesMessageGroupSendDto._();

  factory RecordBoundariesMessageGroupSendDto([
    void updates(RecordBoundariesMessageGroupSendDtoBuilder b),
  ]) = _$RecordBoundariesMessageGroupSendDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesMessageGroupSendDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesMessageGroupSendDto> get serializer =>
      _$RecordBoundariesMessageGroupSendDtoSerializer();
}

class _$RecordBoundariesMessageGroupSendDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesMessageGroupSendDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesMessageGroupSendDto,
    _$RecordBoundariesMessageGroupSendDto,
  ];

  @override
  final String wireName = r'RecordBoundariesMessageGroupSendDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesMessageGroupSendDto object, {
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
    yield r'group_id';
    yield serializers.serialize(
      object.groupId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesMessageGroupSendDto object, {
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
    required RecordBoundariesMessageGroupSendDtoBuilder result,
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
        case r'group_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.groupId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesMessageGroupSendDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesMessageGroupSendDtoBuilder();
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
