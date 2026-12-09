//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'set_message_consent_dto.g.dart';

/// SetMessageConsentDto
///
/// Properties:
/// * [organizationId] - Leaf school (ADR-006).
/// * [subjectId]
/// * [purposeId]
/// * [channel]
/// * [consentGranted]
/// * [purposeEnabled]
/// * [channelEnabled]
/// * [currentRecipientId]
@BuiltValue()
abstract class SetMessageConsentDto
    implements Built<SetMessageConsentDto, SetMessageConsentDtoBuilder> {
  /// Leaf school (ADR-006).
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'purpose_id')
  String get purposeId;

  @BuiltValueField(wireName: r'channel')
  String get channel;

  @BuiltValueField(wireName: r'consent_granted')
  bool get consentGranted;

  @BuiltValueField(wireName: r'purpose_enabled')
  bool get purposeEnabled;

  @BuiltValueField(wireName: r'channel_enabled')
  bool get channelEnabled;

  @BuiltValueField(wireName: r'current_recipient_id')
  String? get currentRecipientId;

  SetMessageConsentDto._();

  factory SetMessageConsentDto([void updates(SetMessageConsentDtoBuilder b)]) =
      _$SetMessageConsentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SetMessageConsentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SetMessageConsentDto> get serializer =>
      _$SetMessageConsentDtoSerializer();
}

class _$SetMessageConsentDtoSerializer
    implements PrimitiveSerializer<SetMessageConsentDto> {
  @override
  final Iterable<Type> types = const [
    SetMessageConsentDto,
    _$SetMessageConsentDto,
  ];

  @override
  final String wireName = r'SetMessageConsentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SetMessageConsentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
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
    yield r'consent_granted';
    yield serializers.serialize(
      object.consentGranted,
      specifiedType: const FullType(bool),
    );
    yield r'purpose_enabled';
    yield serializers.serialize(
      object.purposeEnabled,
      specifiedType: const FullType(bool),
    );
    yield r'channel_enabled';
    yield serializers.serialize(
      object.channelEnabled,
      specifiedType: const FullType(bool),
    );
    if (object.currentRecipientId != null) {
      yield r'current_recipient_id';
      yield serializers.serialize(
        object.currentRecipientId,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SetMessageConsentDto object, {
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
    required SetMessageConsentDtoBuilder result,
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
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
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
        case r'consent_granted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.consentGranted = valueDes;
          break;
        case r'purpose_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.purposeEnabled = valueDes;
          break;
        case r'channel_enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.channelEnabled = valueDes;
          break;
        case r'current_recipient_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.currentRecipientId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SetMessageConsentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SetMessageConsentDtoBuilder();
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
