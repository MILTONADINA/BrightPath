//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_evidence_hold_dto.g.dart';

/// CreateEvidenceHoldDto
///
/// Properties:
/// * [intentId] - Idempotency key for this hold request
/// * [conversationId] - Conversation of the held message
/// * [messageId] - The message to preserve
/// * [purpose]
/// * [holdKind]
/// * [holdUntil] - Expiry instant; required for time_limited, refused for legal_hold
@BuiltValue()
abstract class CreateEvidenceHoldDto
    implements Built<CreateEvidenceHoldDto, CreateEvidenceHoldDtoBuilder> {
  /// Idempotency key for this hold request
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Conversation of the held message
  @BuiltValueField(wireName: r'conversation_id')
  String get conversationId;

  /// The message to preserve
  @BuiltValueField(wireName: r'message_id')
  String get messageId;

  @BuiltValueField(wireName: r'purpose')
  CreateEvidenceHoldDtoPurposeEnum get purpose;
  // enum purposeEnum {  safeguarding,  dispute,  };

  @BuiltValueField(wireName: r'hold_kind')
  CreateEvidenceHoldDtoHoldKindEnum get holdKind;
  // enum holdKindEnum {  legal_hold,  time_limited,  };

  /// Expiry instant; required for time_limited, refused for legal_hold
  @BuiltValueField(wireName: r'hold_until')
  DateTime? get holdUntil;

  CreateEvidenceHoldDto._();

  factory CreateEvidenceHoldDto([
    void updates(CreateEvidenceHoldDtoBuilder b),
  ]) = _$CreateEvidenceHoldDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEvidenceHoldDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEvidenceHoldDto> get serializer =>
      _$CreateEvidenceHoldDtoSerializer();
}

class _$CreateEvidenceHoldDtoSerializer
    implements PrimitiveSerializer<CreateEvidenceHoldDto> {
  @override
  final Iterable<Type> types = const [
    CreateEvidenceHoldDto,
    _$CreateEvidenceHoldDto,
  ];

  @override
  final String wireName = r'CreateEvidenceHoldDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEvidenceHoldDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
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
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(CreateEvidenceHoldDtoPurposeEnum),
    );
    yield r'hold_kind';
    yield serializers.serialize(
      object.holdKind,
      specifiedType: const FullType(CreateEvidenceHoldDtoHoldKindEnum),
    );
    if (object.holdUntil != null) {
      yield r'hold_until';
      yield serializers.serialize(
        object.holdUntil,
        specifiedType: const FullType(DateTime),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateEvidenceHoldDto object, {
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
    required CreateEvidenceHoldDtoBuilder result,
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
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateEvidenceHoldDtoPurposeEnum,
                    ),
                  )
                  as CreateEvidenceHoldDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'hold_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateEvidenceHoldDtoHoldKindEnum,
                    ),
                  )
                  as CreateEvidenceHoldDtoHoldKindEnum;
          result.holdKind = valueDes;
          break;
        case r'hold_until':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.holdUntil = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateEvidenceHoldDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEvidenceHoldDtoBuilder();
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

class CreateEvidenceHoldDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'safeguarding')
  static const CreateEvidenceHoldDtoPurposeEnum safeguarding =
      _$createEvidenceHoldDtoPurposeEnum_safeguarding;
  @BuiltValueEnumConst(wireName: r'dispute')
  static const CreateEvidenceHoldDtoPurposeEnum dispute =
      _$createEvidenceHoldDtoPurposeEnum_dispute;

  static Serializer<CreateEvidenceHoldDtoPurposeEnum> get serializer =>
      _$createEvidenceHoldDtoPurposeEnumSerializer;

  const CreateEvidenceHoldDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CreateEvidenceHoldDtoPurposeEnum> get values =>
      _$createEvidenceHoldDtoPurposeEnumValues;
  static CreateEvidenceHoldDtoPurposeEnum valueOf(String name) =>
      _$createEvidenceHoldDtoPurposeEnumValueOf(name);
}

class CreateEvidenceHoldDtoHoldKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'legal_hold')
  static const CreateEvidenceHoldDtoHoldKindEnum legalHold =
      _$createEvidenceHoldDtoHoldKindEnum_legalHold;
  @BuiltValueEnumConst(wireName: r'time_limited')
  static const CreateEvidenceHoldDtoHoldKindEnum timeLimited =
      _$createEvidenceHoldDtoHoldKindEnum_timeLimited;

  static Serializer<CreateEvidenceHoldDtoHoldKindEnum> get serializer =>
      _$createEvidenceHoldDtoHoldKindEnumSerializer;

  const CreateEvidenceHoldDtoHoldKindEnum._(String name) : super(name);

  static BuiltSet<CreateEvidenceHoldDtoHoldKindEnum> get values =>
      _$createEvidenceHoldDtoHoldKindEnumValues;
  static CreateEvidenceHoldDtoHoldKindEnum valueOf(String name) =>
      _$createEvidenceHoldDtoHoldKindEnumValueOf(name);
}
