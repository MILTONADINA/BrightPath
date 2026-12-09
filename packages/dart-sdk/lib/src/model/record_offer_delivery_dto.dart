//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_offer_delivery_dto.g.dart';

/// RecordOfferDeliveryDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same delivery record.
/// * [channel] - Notification channel name as configured for the adapter.
/// * [accepted] - Whether the provider accepted the message.
/// * [receiptId] - Provider receipt id; required for a delivered result.
@BuiltValue()
abstract class RecordOfferDeliveryDto
    implements Built<RecordOfferDeliveryDto, RecordOfferDeliveryDtoBuilder> {
  /// Client intent id; a replay returns the same delivery record.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Notification channel name as configured for the adapter.
  @BuiltValueField(wireName: r'channel')
  String get channel;

  /// Whether the provider accepted the message.
  @BuiltValueField(wireName: r'accepted')
  bool get accepted;

  /// Provider receipt id; required for a delivered result.
  @BuiltValueField(wireName: r'receipt_id')
  String? get receiptId;

  RecordOfferDeliveryDto._();

  factory RecordOfferDeliveryDto([
    void updates(RecordOfferDeliveryDtoBuilder b),
  ]) = _$RecordOfferDeliveryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordOfferDeliveryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordOfferDeliveryDto> get serializer =>
      _$RecordOfferDeliveryDtoSerializer();
}

class _$RecordOfferDeliveryDtoSerializer
    implements PrimitiveSerializer<RecordOfferDeliveryDto> {
  @override
  final Iterable<Type> types = const [
    RecordOfferDeliveryDto,
    _$RecordOfferDeliveryDto,
  ];

  @override
  final String wireName = r'RecordOfferDeliveryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordOfferDeliveryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
    yield r'accepted';
    yield serializers.serialize(
      object.accepted,
      specifiedType: const FullType(bool),
    );
    if (object.receiptId != null) {
      yield r'receipt_id';
      yield serializers.serialize(
        object.receiptId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordOfferDeliveryDto object, {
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
    required RecordOfferDeliveryDtoBuilder result,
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
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.channel = valueDes;
          break;
        case r'accepted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.accepted = valueDes;
          break;
        case r'receipt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordOfferDeliveryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordOfferDeliveryDtoBuilder();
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
