//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_event_ops_thanks_dto.g.dart';

/// AlumniEventOpsThanksDto
///
/// Properties:
/// * [intentId] - Logical mutation id (replay returns the committed fact)
/// * [organizationId] - Leaf school (ADR-006)
/// * [recipientParticipantId] - Participant (registration) to thank
/// * [contentRef] - Approved minimum-content template reference
/// * [channel] - Channel code; must be an approved channel
@BuiltValue()
abstract class AlumniEventOpsThanksDto
    implements Built<AlumniEventOpsThanksDto, AlumniEventOpsThanksDtoBuilder> {
  /// Logical mutation id (replay returns the committed fact)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (ADR-006)
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Participant (registration) to thank
  @BuiltValueField(wireName: r'recipient_participant_id')
  String get recipientParticipantId;

  /// Approved minimum-content template reference
  @BuiltValueField(wireName: r'content_ref')
  String get contentRef;

  /// Channel code; must be an approved channel
  @BuiltValueField(wireName: r'channel')
  String? get channel;

  AlumniEventOpsThanksDto._();

  factory AlumniEventOpsThanksDto([
    void updates(AlumniEventOpsThanksDtoBuilder b),
  ]) = _$AlumniEventOpsThanksDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniEventOpsThanksDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniEventOpsThanksDto> get serializer =>
      _$AlumniEventOpsThanksDtoSerializer();
}

class _$AlumniEventOpsThanksDtoSerializer
    implements PrimitiveSerializer<AlumniEventOpsThanksDto> {
  @override
  final Iterable<Type> types = const [
    AlumniEventOpsThanksDto,
    _$AlumniEventOpsThanksDto,
  ];

  @override
  final String wireName = r'AlumniEventOpsThanksDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniEventOpsThanksDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'recipient_participant_id';
    yield serializers.serialize(
      object.recipientParticipantId,
      specifiedType: const FullType(String),
    );
    yield r'content_ref';
    yield serializers.serialize(
      object.contentRef,
      specifiedType: const FullType(String),
    );
    if (object.channel != null) {
      yield r'channel';
      yield serializers.serialize(
        object.channel,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniEventOpsThanksDto object, {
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
    required AlumniEventOpsThanksDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'recipient_participant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientParticipantId = valueDes;
          break;
        case r'content_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentRef = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniEventOpsThanksDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniEventOpsThanksDtoBuilder();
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
