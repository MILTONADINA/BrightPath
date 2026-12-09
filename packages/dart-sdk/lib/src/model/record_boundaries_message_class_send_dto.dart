//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_message_class_send_dto.g.dart';

/// RecordBoundariesMessageClassSendDto
///
/// Properties:
/// * [intentId] - Client intent id. A retry with the same intent and body resumes the same accepted message; a different body is refused.
/// * [body]
/// * [attachmentFileIds] - Ids of accepted (confirmed) chat-attachment file objects; URLs are not accepted
/// * [classId] - The class. Its audience is derived by the server from current enrolment and guardian relationships.
@BuiltValue()
abstract class RecordBoundariesMessageClassSendDto
    implements
        Built<
          RecordBoundariesMessageClassSendDto,
          RecordBoundariesMessageClassSendDtoBuilder
        > {
  /// Client intent id. A retry with the same intent and body resumes the same accepted message; a different body is refused.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'body')
  String get body;

  /// Ids of accepted (confirmed) chat-attachment file objects; URLs are not accepted
  @BuiltValueField(wireName: r'attachment_file_ids')
  BuiltList<String>? get attachmentFileIds;

  /// The class. Its audience is derived by the server from current enrolment and guardian relationships.
  @BuiltValueField(wireName: r'class_id')
  String get classId;

  RecordBoundariesMessageClassSendDto._();

  factory RecordBoundariesMessageClassSendDto([
    void updates(RecordBoundariesMessageClassSendDtoBuilder b),
  ]) = _$RecordBoundariesMessageClassSendDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesMessageClassSendDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesMessageClassSendDto> get serializer =>
      _$RecordBoundariesMessageClassSendDtoSerializer();
}

class _$RecordBoundariesMessageClassSendDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesMessageClassSendDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesMessageClassSendDto,
    _$RecordBoundariesMessageClassSendDto,
  ];

  @override
  final String wireName = r'RecordBoundariesMessageClassSendDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesMessageClassSendDto object, {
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
    yield r'class_id';
    yield serializers.serialize(
      object.classId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesMessageClassSendDto object, {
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
    required RecordBoundariesMessageClassSendDtoBuilder result,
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
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesMessageClassSendDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesMessageClassSendDtoBuilder();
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
