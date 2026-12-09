//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_attachment_response_dto.g.dart';

/// DurableProcessAttachmentResponseDto
///
/// Properties:
/// * [id]
/// * [objectId]
/// * [recordType]
/// * [recordId]
/// * [purpose]
/// * [createdAt]
/// * [replayed] - True when this response replays an earlier identical intent
@BuiltValue()
abstract class DurableProcessAttachmentResponseDto
    implements
        Built<
          DurableProcessAttachmentResponseDto,
          DurableProcessAttachmentResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'object_id')
  String get objectId;

  @BuiltValueField(wireName: r'record_type')
  String get recordType;

  @BuiltValueField(wireName: r'record_id')
  String get recordId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// True when this response replays an earlier identical intent
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  DurableProcessAttachmentResponseDto._();

  factory DurableProcessAttachmentResponseDto([
    void updates(DurableProcessAttachmentResponseDtoBuilder b),
  ]) = _$DurableProcessAttachmentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessAttachmentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessAttachmentResponseDto> get serializer =>
      _$DurableProcessAttachmentResponseDtoSerializer();
}

class _$DurableProcessAttachmentResponseDtoSerializer
    implements PrimitiveSerializer<DurableProcessAttachmentResponseDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessAttachmentResponseDto,
    _$DurableProcessAttachmentResponseDto,
  ];

  @override
  final String wireName = r'DurableProcessAttachmentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessAttachmentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'object_id';
    yield serializers.serialize(
      object.objectId,
      specifiedType: const FullType(String),
    );
    yield r'record_type';
    yield serializers.serialize(
      object.recordType,
      specifiedType: const FullType(String),
    );
    yield r'record_id';
    yield serializers.serialize(
      object.recordId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessAttachmentResponseDto object, {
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
    required DurableProcessAttachmentResponseDtoBuilder result,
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
        case r'object_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.objectId = valueDes;
          break;
        case r'record_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordType = valueDes;
          break;
        case r'record_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessAttachmentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessAttachmentResponseDtoBuilder();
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
