//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_transcript_custody_dto.g.dart';

/// RecordTranscriptCustodyDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [recipientRef] - Opaque recipient or receipt reference
/// * [receiptAt] - When the receipt was signed
@BuiltValue()
abstract class RecordTranscriptCustodyDto
    implements
        Built<RecordTranscriptCustodyDto, RecordTranscriptCustodyDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Opaque recipient or receipt reference
  @BuiltValueField(wireName: r'recipient_ref')
  String get recipientRef;

  /// When the receipt was signed
  @BuiltValueField(wireName: r'receipt_at')
  DateTime get receiptAt;

  RecordTranscriptCustodyDto._();

  factory RecordTranscriptCustodyDto([
    void updates(RecordTranscriptCustodyDtoBuilder b),
  ]) = _$RecordTranscriptCustodyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordTranscriptCustodyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordTranscriptCustodyDto> get serializer =>
      _$RecordTranscriptCustodyDtoSerializer();
}

class _$RecordTranscriptCustodyDtoSerializer
    implements PrimitiveSerializer<RecordTranscriptCustodyDto> {
  @override
  final Iterable<Type> types = const [
    RecordTranscriptCustodyDto,
    _$RecordTranscriptCustodyDto,
  ];

  @override
  final String wireName = r'RecordTranscriptCustodyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordTranscriptCustodyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'recipient_ref';
    yield serializers.serialize(
      object.recipientRef,
      specifiedType: const FullType(String),
    );
    yield r'receipt_at';
    yield serializers.serialize(
      object.receiptAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordTranscriptCustodyDto object, {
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
    required RecordTranscriptCustodyDtoBuilder result,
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
        case r'recipient_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientRef = valueDes;
          break;
        case r'receipt_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.receiptAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordTranscriptCustodyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordTranscriptCustodyDtoBuilder();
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
