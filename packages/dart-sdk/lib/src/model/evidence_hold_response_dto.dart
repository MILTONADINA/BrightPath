//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'evidence_hold_response_dto.g.dart';

/// EvidenceHoldResponseDto
///
/// Properties:
/// * [id]
/// * [messageId]
/// * [purpose]
/// * [holdKind]
/// * [holdUntil]
/// * [createdAt]
@BuiltValue()
abstract class EvidenceHoldResponseDto
    implements Built<EvidenceHoldResponseDto, EvidenceHoldResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'message_id')
  String get messageId;

  @BuiltValueField(wireName: r'purpose')
  EvidenceHoldResponseDtoPurposeEnum get purpose;
  // enum purposeEnum {  safeguarding,  dispute,  };

  @BuiltValueField(wireName: r'hold_kind')
  EvidenceHoldResponseDtoHoldKindEnum get holdKind;
  // enum holdKindEnum {  legal_hold,  time_limited,  };

  @BuiltValueField(wireName: r'hold_until')
  JsonObject? get holdUntil;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  EvidenceHoldResponseDto._();

  factory EvidenceHoldResponseDto([
    void updates(EvidenceHoldResponseDtoBuilder b),
  ]) = _$EvidenceHoldResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EvidenceHoldResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EvidenceHoldResponseDto> get serializer =>
      _$EvidenceHoldResponseDtoSerializer();
}

class _$EvidenceHoldResponseDtoSerializer
    implements PrimitiveSerializer<EvidenceHoldResponseDto> {
  @override
  final Iterable<Type> types = const [
    EvidenceHoldResponseDto,
    _$EvidenceHoldResponseDto,
  ];

  @override
  final String wireName = r'EvidenceHoldResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EvidenceHoldResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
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
      specifiedType: const FullType(EvidenceHoldResponseDtoPurposeEnum),
    );
    yield r'hold_kind';
    yield serializers.serialize(
      object.holdKind,
      specifiedType: const FullType(EvidenceHoldResponseDtoHoldKindEnum),
    );
    if (object.holdUntil != null) {
      yield r'hold_until';
      yield serializers.serialize(
        object.holdUntil,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EvidenceHoldResponseDto object, {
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
    required EvidenceHoldResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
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
                      EvidenceHoldResponseDtoPurposeEnum,
                    ),
                  )
                  as EvidenceHoldResponseDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'hold_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EvidenceHoldResponseDtoHoldKindEnum,
                    ),
                  )
                  as EvidenceHoldResponseDtoHoldKindEnum;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EvidenceHoldResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EvidenceHoldResponseDtoBuilder();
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

class EvidenceHoldResponseDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'safeguarding')
  static const EvidenceHoldResponseDtoPurposeEnum safeguarding =
      _$evidenceHoldResponseDtoPurposeEnum_safeguarding;
  @BuiltValueEnumConst(wireName: r'dispute')
  static const EvidenceHoldResponseDtoPurposeEnum dispute =
      _$evidenceHoldResponseDtoPurposeEnum_dispute;

  static Serializer<EvidenceHoldResponseDtoPurposeEnum> get serializer =>
      _$evidenceHoldResponseDtoPurposeEnumSerializer;

  const EvidenceHoldResponseDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<EvidenceHoldResponseDtoPurposeEnum> get values =>
      _$evidenceHoldResponseDtoPurposeEnumValues;
  static EvidenceHoldResponseDtoPurposeEnum valueOf(String name) =>
      _$evidenceHoldResponseDtoPurposeEnumValueOf(name);
}

class EvidenceHoldResponseDtoHoldKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'legal_hold')
  static const EvidenceHoldResponseDtoHoldKindEnum legalHold =
      _$evidenceHoldResponseDtoHoldKindEnum_legalHold;
  @BuiltValueEnumConst(wireName: r'time_limited')
  static const EvidenceHoldResponseDtoHoldKindEnum timeLimited =
      _$evidenceHoldResponseDtoHoldKindEnum_timeLimited;

  static Serializer<EvidenceHoldResponseDtoHoldKindEnum> get serializer =>
      _$evidenceHoldResponseDtoHoldKindEnumSerializer;

  const EvidenceHoldResponseDtoHoldKindEnum._(String name) : super(name);

  static BuiltSet<EvidenceHoldResponseDtoHoldKindEnum> get values =>
      _$evidenceHoldResponseDtoHoldKindEnumValues;
  static EvidenceHoldResponseDtoHoldKindEnum valueOf(String name) =>
      _$evidenceHoldResponseDtoHoldKindEnumValueOf(name);
}
