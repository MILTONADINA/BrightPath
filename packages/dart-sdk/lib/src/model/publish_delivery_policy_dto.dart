//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_delivery_policy_dto.g.dart';

/// PublishDeliveryPolicyDto
///
/// Properties:
/// * [intentId] - Client intent; an exact replay returns the same record
/// * [reason]
/// * [evidence]
/// * [provenance]
/// * [draftId] - Stored draft to publish
/// * [baseVersion] - Version this one follows
@BuiltValue()
abstract class PublishDeliveryPolicyDto
    implements
        Built<PublishDeliveryPolicyDto, PublishDeliveryPolicyDtoBuilder> {
  /// Client intent; an exact replay returns the same record
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence')
  String get evidence;

  @BuiltValueField(wireName: r'provenance')
  String get provenance;

  /// Stored draft to publish
  @BuiltValueField(wireName: r'draft_id')
  String get draftId;

  /// Version this one follows
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  PublishDeliveryPolicyDto._();

  factory PublishDeliveryPolicyDto(
          [void updates(PublishDeliveryPolicyDtoBuilder b)]) =
      _$PublishDeliveryPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishDeliveryPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishDeliveryPolicyDto> get serializer =>
      _$PublishDeliveryPolicyDtoSerializer();
}

class _$PublishDeliveryPolicyDtoSerializer
    implements PrimitiveSerializer<PublishDeliveryPolicyDto> {
  @override
  final Iterable<Type> types = const [
    PublishDeliveryPolicyDto,
    _$PublishDeliveryPolicyDto
  ];

  @override
  final String wireName = r'PublishDeliveryPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishDeliveryPolicyDto object, {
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
    yield r'draft_id';
    yield serializers.serialize(
      object.draftId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishDeliveryPolicyDto object, {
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
    required PublishDeliveryPolicyDtoBuilder result,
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
        case r'draft_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftId = valueDes;
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishDeliveryPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishDeliveryPolicyDtoBuilder();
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
