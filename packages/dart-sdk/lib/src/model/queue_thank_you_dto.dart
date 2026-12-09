//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'queue_thank_you_dto.g.dart';

/// QueueThankYouDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
/// * [intentId]
/// * [subjectId]
/// * [recipientId] - Recipient at queue time.
/// * [purposeId]
/// * [channel]
/// * [bodyFields] - Template fields the message carries, e.g. amount, purpose.
/// * [necessityApproved]
/// * [deliveryMode]
/// * [claimsProviderConfirmation] - True when the text claims a provider confirmed the payment.
@BuiltValue()
abstract class QueueThankYouDto
    implements Built<QueueThankYouDto, QueueThankYouDtoBuilder> {
  /// Leaf school (ADR-006).
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  /// Recipient at queue time.
  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  @BuiltValueField(wireName: r'purpose_id')
  String get purposeId;

  @BuiltValueField(wireName: r'channel')
  String get channel;

  /// Template fields the message carries, e.g. amount, purpose.
  @BuiltValueField(wireName: r'body_fields')
  BuiltList<String> get bodyFields;

  @BuiltValueField(wireName: r'necessity_approved')
  bool get necessityApproved;

  @BuiltValueField(wireName: r'delivery_mode')
  QueueThankYouDtoDeliveryModeEnum get deliveryMode;
  // enum deliveryModeEnum {  provider,  manual_receipt,  };

  /// True when the text claims a provider confirmed the payment.
  @BuiltValueField(wireName: r'claims_provider_confirmation')
  bool get claimsProviderConfirmation;

  QueueThankYouDto._();

  factory QueueThankYouDto([void updates(QueueThankYouDtoBuilder b)]) =
      _$QueueThankYouDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(QueueThankYouDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<QueueThankYouDto> get serializer =>
      _$QueueThankYouDtoSerializer();
}

class _$QueueThankYouDtoSerializer
    implements PrimitiveSerializer<QueueThankYouDto> {
  @override
  final Iterable<Type> types = const [QueueThankYouDto, _$QueueThankYouDto];

  @override
  final String wireName = r'QueueThankYouDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    QueueThankYouDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
    yield r'purpose_id';
    yield serializers.serialize(
      object.purposeId,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
    yield r'body_fields';
    yield serializers.serialize(
      object.bodyFields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'necessity_approved';
    yield serializers.serialize(
      object.necessityApproved,
      specifiedType: const FullType(bool),
    );
    yield r'delivery_mode';
    yield serializers.serialize(
      object.deliveryMode,
      specifiedType: const FullType(QueueThankYouDtoDeliveryModeEnum),
    );
    yield r'claims_provider_confirmation';
    yield serializers.serialize(
      object.claimsProviderConfirmation,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    QueueThankYouDto object, {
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
    required QueueThankYouDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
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
        case r'purpose_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purposeId = valueDes;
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
        case r'body_fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.bodyFields.replace(valueDes);
          break;
        case r'necessity_approved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.necessityApproved = valueDes;
          break;
        case r'delivery_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      QueueThankYouDtoDeliveryModeEnum,
                    ),
                  )
                  as QueueThankYouDtoDeliveryModeEnum;
          result.deliveryMode = valueDes;
          break;
        case r'claims_provider_confirmation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.claimsProviderConfirmation = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  QueueThankYouDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = QueueThankYouDtoBuilder();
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

class QueueThankYouDtoDeliveryModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'provider')
  static const QueueThankYouDtoDeliveryModeEnum provider =
      _$queueThankYouDtoDeliveryModeEnum_provider;
  @BuiltValueEnumConst(wireName: r'manual_receipt')
  static const QueueThankYouDtoDeliveryModeEnum manualReceipt =
      _$queueThankYouDtoDeliveryModeEnum_manualReceipt;

  static Serializer<QueueThankYouDtoDeliveryModeEnum> get serializer =>
      _$queueThankYouDtoDeliveryModeEnumSerializer;

  const QueueThankYouDtoDeliveryModeEnum._(String name) : super(name);

  static BuiltSet<QueueThankYouDtoDeliveryModeEnum> get values =>
      _$queueThankYouDtoDeliveryModeEnumValues;
  static QueueThankYouDtoDeliveryModeEnum valueOf(String name) =>
      _$queueThankYouDtoDeliveryModeEnumValueOf(name);
}
