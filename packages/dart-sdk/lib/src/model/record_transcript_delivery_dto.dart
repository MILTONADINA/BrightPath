//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_transcript_delivery_dto.g.dart';

/// RecordTranscriptDeliveryDto
///
/// Properties:
/// * [intentId] - Client idempotency key. A retry with the same key returns the same delivery record.
/// * [purposeCode] - Approved purpose code (for example transfer or scholarship)
/// * [recipientId] - Opaque identifier of the recipient the transcript was delivered to
/// * [deliveredAt] - When the transcript was delivered
@BuiltValue()
abstract class RecordTranscriptDeliveryDto
    implements
        Built<RecordTranscriptDeliveryDto, RecordTranscriptDeliveryDtoBuilder> {
  /// Client idempotency key. A retry with the same key returns the same delivery record.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Approved purpose code (for example transfer or scholarship)
  @BuiltValueField(wireName: r'purpose_code')
  String get purposeCode;

  /// Opaque identifier of the recipient the transcript was delivered to
  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  /// When the transcript was delivered
  @BuiltValueField(wireName: r'delivered_at')
  DateTime get deliveredAt;

  RecordTranscriptDeliveryDto._();

  factory RecordTranscriptDeliveryDto([
    void updates(RecordTranscriptDeliveryDtoBuilder b),
  ]) = _$RecordTranscriptDeliveryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordTranscriptDeliveryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordTranscriptDeliveryDto> get serializer =>
      _$RecordTranscriptDeliveryDtoSerializer();
}

class _$RecordTranscriptDeliveryDtoSerializer
    implements PrimitiveSerializer<RecordTranscriptDeliveryDto> {
  @override
  final Iterable<Type> types = const [
    RecordTranscriptDeliveryDto,
    _$RecordTranscriptDeliveryDto,
  ];

  @override
  final String wireName = r'RecordTranscriptDeliveryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordTranscriptDeliveryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'purpose_code';
    yield serializers.serialize(
      object.purposeCode,
      specifiedType: const FullType(String),
    );
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
    yield r'delivered_at';
    yield serializers.serialize(
      object.deliveredAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordTranscriptDeliveryDto object, {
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
    required RecordTranscriptDeliveryDtoBuilder result,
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
        case r'purpose_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purposeCode = valueDes;
          break;
        case r'recipient_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientId = valueDes;
          break;
        case r'delivered_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.deliveredAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordTranscriptDeliveryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordTranscriptDeliveryDtoBuilder();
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
