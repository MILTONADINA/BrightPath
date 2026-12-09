//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'evidence_snapshot_response_dto.g.dart';

/// EvidenceSnapshotResponseDto
///
/// Properties:
/// * [holdId]
/// * [purpose]
/// * [holdKind]
/// * [holdUntil]
/// * [conversationId]
/// * [messageId]
/// * [senderId]
/// * [content] - The message content as held when the hold was placed
/// * [contentDigest] - SHA-256 hex digest of the held content
/// * [capturedAt]
@BuiltValue()
abstract class EvidenceSnapshotResponseDto
    implements
        Built<EvidenceSnapshotResponseDto, EvidenceSnapshotResponseDtoBuilder> {
  @BuiltValueField(wireName: r'hold_id')
  String get holdId;

  @BuiltValueField(wireName: r'purpose')
  EvidenceSnapshotResponseDtoPurposeEnum get purpose;
  // enum purposeEnum {  safeguarding,  dispute,  };

  @BuiltValueField(wireName: r'hold_kind')
  EvidenceSnapshotResponseDtoHoldKindEnum get holdKind;
  // enum holdKindEnum {  legal_hold,  time_limited,  };

  @BuiltValueField(wireName: r'hold_until')
  JsonObject? get holdUntil;

  @BuiltValueField(wireName: r'conversation_id')
  String get conversationId;

  @BuiltValueField(wireName: r'message_id')
  String get messageId;

  @BuiltValueField(wireName: r'sender_id')
  String get senderId;

  /// The message content as held when the hold was placed
  @BuiltValueField(wireName: r'content')
  String get content;

  /// SHA-256 hex digest of the held content
  @BuiltValueField(wireName: r'content_digest')
  String get contentDigest;

  @BuiltValueField(wireName: r'captured_at')
  DateTime get capturedAt;

  EvidenceSnapshotResponseDto._();

  factory EvidenceSnapshotResponseDto([
    void updates(EvidenceSnapshotResponseDtoBuilder b),
  ]) = _$EvidenceSnapshotResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EvidenceSnapshotResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EvidenceSnapshotResponseDto> get serializer =>
      _$EvidenceSnapshotResponseDtoSerializer();
}

class _$EvidenceSnapshotResponseDtoSerializer
    implements PrimitiveSerializer<EvidenceSnapshotResponseDto> {
  @override
  final Iterable<Type> types = const [
    EvidenceSnapshotResponseDto,
    _$EvidenceSnapshotResponseDto,
  ];

  @override
  final String wireName = r'EvidenceSnapshotResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EvidenceSnapshotResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'hold_id';
    yield serializers.serialize(
      object.holdId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(EvidenceSnapshotResponseDtoPurposeEnum),
    );
    yield r'hold_kind';
    yield serializers.serialize(
      object.holdKind,
      specifiedType: const FullType(EvidenceSnapshotResponseDtoHoldKindEnum),
    );
    if (object.holdUntil != null) {
      yield r'hold_until';
      yield serializers.serialize(
        object.holdUntil,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    yield r'conversation_id';
    yield serializers.serialize(
      object.conversationId,
      specifiedType: const FullType(String),
    );
    yield r'message_id';
    yield serializers.serialize(
      object.messageId,
      specifiedType: const FullType(String),
    );
    yield r'sender_id';
    yield serializers.serialize(
      object.senderId,
      specifiedType: const FullType(String),
    );
    yield r'content';
    yield serializers.serialize(
      object.content,
      specifiedType: const FullType(String),
    );
    yield r'content_digest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
    yield r'captured_at';
    yield serializers.serialize(
      object.capturedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EvidenceSnapshotResponseDto object, {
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
    required EvidenceSnapshotResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'hold_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.holdId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EvidenceSnapshotResponseDtoPurposeEnum,
                    ),
                  )
                  as EvidenceSnapshotResponseDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'hold_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EvidenceSnapshotResponseDtoHoldKindEnum,
                    ),
                  )
                  as EvidenceSnapshotResponseDtoHoldKindEnum;
          result.holdKind = valueDes;
          break;
        case r'hold_until':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.holdUntil = valueDes;
          break;
        case r'conversation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.conversationId = valueDes;
          break;
        case r'message_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.messageId = valueDes;
          break;
        case r'sender_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.senderId = valueDes;
          break;
        case r'content':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.content = valueDes;
          break;
        case r'content_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentDigest = valueDes;
          break;
        case r'captured_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.capturedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EvidenceSnapshotResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EvidenceSnapshotResponseDtoBuilder();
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

class EvidenceSnapshotResponseDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'safeguarding')
  static const EvidenceSnapshotResponseDtoPurposeEnum safeguarding =
      _$evidenceSnapshotResponseDtoPurposeEnum_safeguarding;
  @BuiltValueEnumConst(wireName: r'dispute')
  static const EvidenceSnapshotResponseDtoPurposeEnum dispute =
      _$evidenceSnapshotResponseDtoPurposeEnum_dispute;

  static Serializer<EvidenceSnapshotResponseDtoPurposeEnum> get serializer =>
      _$evidenceSnapshotResponseDtoPurposeEnumSerializer;

  const EvidenceSnapshotResponseDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<EvidenceSnapshotResponseDtoPurposeEnum> get values =>
      _$evidenceSnapshotResponseDtoPurposeEnumValues;
  static EvidenceSnapshotResponseDtoPurposeEnum valueOf(String name) =>
      _$evidenceSnapshotResponseDtoPurposeEnumValueOf(name);
}

class EvidenceSnapshotResponseDtoHoldKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'legal_hold')
  static const EvidenceSnapshotResponseDtoHoldKindEnum legalHold =
      _$evidenceSnapshotResponseDtoHoldKindEnum_legalHold;
  @BuiltValueEnumConst(wireName: r'time_limited')
  static const EvidenceSnapshotResponseDtoHoldKindEnum timeLimited =
      _$evidenceSnapshotResponseDtoHoldKindEnum_timeLimited;

  static Serializer<EvidenceSnapshotResponseDtoHoldKindEnum> get serializer =>
      _$evidenceSnapshotResponseDtoHoldKindEnumSerializer;

  const EvidenceSnapshotResponseDtoHoldKindEnum._(String name) : super(name);

  static BuiltSet<EvidenceSnapshotResponseDtoHoldKindEnum> get values =>
      _$evidenceSnapshotResponseDtoHoldKindEnumValues;
  static EvidenceSnapshotResponseDtoHoldKindEnum valueOf(String name) =>
      _$evidenceSnapshotResponseDtoHoldKindEnumValueOf(name);
}
