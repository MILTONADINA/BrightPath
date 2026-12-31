//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'prepare_delivery_policy_draft_dto.g.dart';

/// PrepareDeliveryPolicyDraftDto
///
/// Properties:
/// * [intentId] - Client intent; an exact replay returns the same record
/// * [reason]
/// * [evidence]
/// * [provenance]
/// * [channels]
/// * [recipientRelationships]
/// * [effectiveFrom]
/// * [effectiveTo]
@BuiltValue()
abstract class PrepareDeliveryPolicyDraftDto
    implements
        Built<PrepareDeliveryPolicyDraftDto,
            PrepareDeliveryPolicyDraftDtoBuilder> {
  /// Client intent; an exact replay returns the same record
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence')
  String get evidence;

  @BuiltValueField(wireName: r'provenance')
  String get provenance;

  @BuiltValueField(wireName: r'channels')
  BuiltList<String> get channels;

  @BuiltValueField(wireName: r'recipient_relationships')
  BuiltList<String> get recipientRelationships;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  JsonObject? get effectiveTo;

  PrepareDeliveryPolicyDraftDto._();

  factory PrepareDeliveryPolicyDraftDto(
          [void updates(PrepareDeliveryPolicyDraftDtoBuilder b)]) =
      _$PrepareDeliveryPolicyDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrepareDeliveryPolicyDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrepareDeliveryPolicyDraftDto> get serializer =>
      _$PrepareDeliveryPolicyDraftDtoSerializer();
}

class _$PrepareDeliveryPolicyDraftDtoSerializer
    implements PrimitiveSerializer<PrepareDeliveryPolicyDraftDto> {
  @override
  final Iterable<Type> types = const [
    PrepareDeliveryPolicyDraftDto,
    _$PrepareDeliveryPolicyDraftDto
  ];

  @override
  final String wireName = r'PrepareDeliveryPolicyDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrepareDeliveryPolicyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(String),
    );
    yield r'provenance';
    yield serializers.serialize(
      object.provenance,
      specifiedType: const FullType(String),
    );
    yield r'channels';
    yield serializers.serialize(
      object.channels,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'recipient_relationships';
    yield serializers.serialize(
      object.recipientRelationships,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrepareDeliveryPolicyDraftDto object, {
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
    required PrepareDeliveryPolicyDraftDtoBuilder result,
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
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidence = valueDes;
          break;
        case r'provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenance = valueDes;
          break;
        case r'channels':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.channels.replace(valueDes);
          break;
        case r'recipient_relationships':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.recipientRelationships.replace(valueDes);
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrepareDeliveryPolicyDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrepareDeliveryPolicyDraftDtoBuilder();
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
