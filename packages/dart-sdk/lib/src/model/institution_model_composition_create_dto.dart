//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_composition_create_dto.g.dart';

/// InstitutionModelCompositionCreateDto
///
/// Properties:
/// * [organizationId] - Leaf school organization (ADR-006); never the group root.
/// * [intentId] - Client intent id; send the same value as Idempotency-Key.
/// * [purposeId] - The one purpose this content is for.
/// * [channel]
/// * [contentVersion] - Exact content version being composed.
/// * [subject]
/// * [body]
/// * [recipientIds] - Not accepted: any value answers 400 COMMUNICATION.RECIPIENTS.NOT_ACCEPTED.
/// * [recipients] - Not accepted: any value answers 400 COMMUNICATION.RECIPIENTS.NOT_ACCEPTED.
/// * [audience] - Not accepted: any value answers 400 COMMUNICATION.RECIPIENTS.NOT_ACCEPTED.
@BuiltValue()
abstract class InstitutionModelCompositionCreateDto
    implements
        Built<
          InstitutionModelCompositionCreateDto,
          InstitutionModelCompositionCreateDtoBuilder
        > {
  /// Leaf school organization (ADR-006); never the group root.
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id; send the same value as Idempotency-Key.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The one purpose this content is for.
  @BuiltValueField(wireName: r'purpose_id')
  String get purposeId;

  @BuiltValueField(wireName: r'channel')
  String get channel;

  /// Exact content version being composed.
  @BuiltValueField(wireName: r'content_version')
  num get contentVersion;

  @BuiltValueField(wireName: r'subject')
  String? get subject;

  @BuiltValueField(wireName: r'body')
  String get body;

  /// Not accepted: any value answers 400 COMMUNICATION.RECIPIENTS.NOT_ACCEPTED.
  @Deprecated('recipientIds has been deprecated')
  @BuiltValueField(wireName: r'recipient_ids')
  JsonObject? get recipientIds;

  /// Not accepted: any value answers 400 COMMUNICATION.RECIPIENTS.NOT_ACCEPTED.
  @Deprecated('recipients has been deprecated')
  @BuiltValueField(wireName: r'recipients')
  JsonObject? get recipients;

  /// Not accepted: any value answers 400 COMMUNICATION.RECIPIENTS.NOT_ACCEPTED.
  @Deprecated('audience has been deprecated')
  @BuiltValueField(wireName: r'audience')
  JsonObject? get audience;

  InstitutionModelCompositionCreateDto._();

  factory InstitutionModelCompositionCreateDto([
    void updates(InstitutionModelCompositionCreateDtoBuilder b),
  ]) = _$InstitutionModelCompositionCreateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelCompositionCreateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelCompositionCreateDto> get serializer =>
      _$InstitutionModelCompositionCreateDtoSerializer();
}

class _$InstitutionModelCompositionCreateDtoSerializer
    implements PrimitiveSerializer<InstitutionModelCompositionCreateDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelCompositionCreateDto,
    _$InstitutionModelCompositionCreateDto,
  ];

  @override
  final String wireName = r'InstitutionModelCompositionCreateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelCompositionCreateDto object, {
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
    yield r'content_version';
    yield serializers.serialize(
      object.contentVersion,
      specifiedType: const FullType(num),
    );
    if (object.subject != null) {
      yield r'subject';
      yield serializers.serialize(
        object.subject,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
    if (object.recipientIds != null) {
      yield r'recipient_ids';
      yield serializers.serialize(
        object.recipientIds,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.recipients != null) {
      yield r'recipients';
      yield serializers.serialize(
        object.recipients,
        specifiedType: const FullType(JsonObject),
      );
    }
    if (object.audience != null) {
      yield r'audience';
      yield serializers.serialize(
        object.audience,
        specifiedType: const FullType(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelCompositionCreateDto object, {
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
    required InstitutionModelCompositionCreateDtoBuilder result,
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
        case r'content_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.contentVersion = valueDes;
          break;
        case r'subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.subject = valueDes;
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
        case r'recipient_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.recipientIds = valueDes;
          break;
        case r'recipients':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.recipients = valueDes;
          break;
        case r'audience':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(JsonObject),
                  )
                  as JsonObject;
          result.audience = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelCompositionCreateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelCompositionCreateDtoBuilder();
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
