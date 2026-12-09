//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_review_receipt_dto.g.dart';

/// ResearchReviewReceiptDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [dueAt] - Review deadline for this appointment (ISO 8601 instant)
/// * [receiptReceived] - Whether the examiner's receipt is held (a lost receipt is false)
/// * [vivaRecorded] - Whether the viva the programme rule requires is recorded
@BuiltValue()
abstract class ResearchReviewReceiptDto
    implements
        Built<ResearchReviewReceiptDto, ResearchReviewReceiptDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Review deadline for this appointment (ISO 8601 instant)
  @BuiltValueField(wireName: r'due_at')
  DateTime get dueAt;

  /// Whether the examiner's receipt is held (a lost receipt is false)
  @BuiltValueField(wireName: r'receipt_received')
  bool get receiptReceived;

  /// Whether the viva the programme rule requires is recorded
  @BuiltValueField(wireName: r'viva_recorded')
  bool get vivaRecorded;

  ResearchReviewReceiptDto._();

  factory ResearchReviewReceiptDto([
    void updates(ResearchReviewReceiptDtoBuilder b),
  ]) = _$ResearchReviewReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchReviewReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchReviewReceiptDto> get serializer =>
      _$ResearchReviewReceiptDtoSerializer();
}

class _$ResearchReviewReceiptDtoSerializer
    implements PrimitiveSerializer<ResearchReviewReceiptDto> {
  @override
  final Iterable<Type> types = const [
    ResearchReviewReceiptDto,
    _$ResearchReviewReceiptDto,
  ];

  @override
  final String wireName = r'ResearchReviewReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchReviewReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'due_at';
    yield serializers.serialize(
      object.dueAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'receipt_received';
    yield serializers.serialize(
      object.receiptReceived,
      specifiedType: const FullType(bool),
    );
    yield r'viva_recorded';
    yield serializers.serialize(
      object.vivaRecorded,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchReviewReceiptDto object, {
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
    required ResearchReviewReceiptDtoBuilder result,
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
        case r'due_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.dueAt = valueDes;
          break;
        case r'receipt_received':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.receiptReceived = valueDes;
          break;
        case r'viva_recorded':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.vivaRecorded = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchReviewReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchReviewReceiptDtoBuilder();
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
