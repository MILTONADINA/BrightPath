//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'draft_webhook_retention_dto.g.dart';

/// DraftWebhookRetentionDto
///
/// Properties:
/// * [intentId]
/// * [outboxRetentionDays]
/// * [historyRetentionDays]
/// * [decisionRef]
@BuiltValue()
abstract class DraftWebhookRetentionDto
    implements
        Built<DraftWebhookRetentionDto, DraftWebhookRetentionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outboxRetentionDays')
  num get outboxRetentionDays;

  @BuiltValueField(wireName: r'historyRetentionDays')
  num get historyRetentionDays;

  @BuiltValueField(wireName: r'decisionRef')
  String get decisionRef;

  DraftWebhookRetentionDto._();

  factory DraftWebhookRetentionDto(
          [void updates(DraftWebhookRetentionDtoBuilder b)]) =
      _$DraftWebhookRetentionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DraftWebhookRetentionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DraftWebhookRetentionDto> get serializer =>
      _$DraftWebhookRetentionDtoSerializer();
}

class _$DraftWebhookRetentionDtoSerializer
    implements PrimitiveSerializer<DraftWebhookRetentionDto> {
  @override
  final Iterable<Type> types = const [
    DraftWebhookRetentionDto,
    _$DraftWebhookRetentionDto
  ];

  @override
  final String wireName = r'DraftWebhookRetentionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DraftWebhookRetentionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outboxRetentionDays';
    yield serializers.serialize(
      object.outboxRetentionDays,
      specifiedType: const FullType(num),
    );
    yield r'historyRetentionDays';
    yield serializers.serialize(
      object.historyRetentionDays,
      specifiedType: const FullType(num),
    );
    yield r'decisionRef';
    yield serializers.serialize(
      object.decisionRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DraftWebhookRetentionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required DraftWebhookRetentionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'outboxRetentionDays':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.outboxRetentionDays = valueDes;
          break;
        case r'historyRetentionDays':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.historyRetentionDays = valueDes;
          break;
        case r'decisionRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.decisionRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DraftWebhookRetentionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DraftWebhookRetentionDtoBuilder();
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
