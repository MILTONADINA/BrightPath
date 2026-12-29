//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cost_approval_request_dto.g.dart';

/// CostApprovalRequestDto
///
/// Properties:
/// * [intentId] - Replay key; the same request applies once
/// * [reason]
/// * [evidenceRef]
/// * [provenance]
/// * [purpose]
/// * [channel]
/// * [budgetReference]
/// * [amountMinor] - Whole minor units of the currency, as exact decimal text
/// * [currency] - ISO 4217 code
/// * [expiresAt]
@BuiltValue()
abstract class CostApprovalRequestDto
    implements Built<CostApprovalRequestDto, CostApprovalRequestDtoBuilder> {
  /// Replay key; the same request applies once
  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'provenance')
  String get provenance;

  @BuiltValueField(wireName: r'purpose')
  CostApprovalRequestDtoPurposeEnum get purpose;
  // enum purposeEnum {  NEWSLETTER,  EVENT_REMINDER,  EMERGENCY,  FUNDRAISING,  };

  @BuiltValueField(wireName: r'channel')
  CostApprovalRequestDtoChannelEnum get channel;
  // enum channelEnum {  SMS,  WHATSAPP,  };

  @BuiltValueField(wireName: r'budgetReference')
  String get budgetReference;

  /// Whole minor units of the currency, as exact decimal text
  @BuiltValueField(wireName: r'amountMinor')
  String get amountMinor;

  /// ISO 4217 code
  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'expiresAt')
  DateTime? get expiresAt;

  CostApprovalRequestDto._();

  factory CostApprovalRequestDto(
          [void updates(CostApprovalRequestDtoBuilder b)]) =
      _$CostApprovalRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CostApprovalRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CostApprovalRequestDto> get serializer =>
      _$CostApprovalRequestDtoSerializer();
}

class _$CostApprovalRequestDtoSerializer
    implements PrimitiveSerializer<CostApprovalRequestDto> {
  @override
  final Iterable<Type> types = const [
    CostApprovalRequestDto,
    _$CostApprovalRequestDto
  ];

  @override
  final String wireName = r'CostApprovalRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CostApprovalRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidenceRef';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'provenance';
    yield serializers.serialize(
      object.provenance,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(CostApprovalRequestDtoPurposeEnum),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(CostApprovalRequestDtoChannelEnum),
    );
    yield r'budgetReference';
    yield serializers.serialize(
      object.budgetReference,
      specifiedType: const FullType(String),
    );
    yield r'amountMinor';
    yield serializers.serialize(
      object.amountMinor,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'expiresAt';
    yield object.expiresAt == null
        ? null
        : serializers.serialize(
            object.expiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CostApprovalRequestDto object, {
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
    required CostApprovalRequestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intentId':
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
        case r'evidenceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenance = valueDes;
          break;
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CostApprovalRequestDtoPurposeEnum),
          ) as CostApprovalRequestDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'channel':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CostApprovalRequestDtoChannelEnum),
          ) as CostApprovalRequestDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'budgetReference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.budgetReference = valueDes;
          break;
        case r'amountMinor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.amountMinor = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        case r'expiresAt':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CostApprovalRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CostApprovalRequestDtoBuilder();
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

class CostApprovalRequestDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NEWSLETTER')
  static const CostApprovalRequestDtoPurposeEnum NEWSLETTER =
      _$costApprovalRequestDtoPurposeEnum_NEWSLETTER;
  @BuiltValueEnumConst(wireName: r'EVENT_REMINDER')
  static const CostApprovalRequestDtoPurposeEnum EVENT_REMINDER =
      _$costApprovalRequestDtoPurposeEnum_EVENT_REMINDER;
  @BuiltValueEnumConst(wireName: r'EMERGENCY')
  static const CostApprovalRequestDtoPurposeEnum EMERGENCY =
      _$costApprovalRequestDtoPurposeEnum_EMERGENCY;
  @BuiltValueEnumConst(wireName: r'FUNDRAISING')
  static const CostApprovalRequestDtoPurposeEnum FUNDRAISING =
      _$costApprovalRequestDtoPurposeEnum_FUNDRAISING;

  static Serializer<CostApprovalRequestDtoPurposeEnum> get serializer =>
      _$costApprovalRequestDtoPurposeEnumSerializer;

  const CostApprovalRequestDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CostApprovalRequestDtoPurposeEnum> get values =>
      _$costApprovalRequestDtoPurposeEnumValues;
  static CostApprovalRequestDtoPurposeEnum valueOf(String name) =>
      _$costApprovalRequestDtoPurposeEnumValueOf(name);
}

class CostApprovalRequestDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SMS')
  static const CostApprovalRequestDtoChannelEnum SMS =
      _$costApprovalRequestDtoChannelEnum_SMS;
  @BuiltValueEnumConst(wireName: r'WHATSAPP')
  static const CostApprovalRequestDtoChannelEnum WHATSAPP =
      _$costApprovalRequestDtoChannelEnum_WHATSAPP;

  static Serializer<CostApprovalRequestDtoChannelEnum> get serializer =>
      _$costApprovalRequestDtoChannelEnumSerializer;

  const CostApprovalRequestDtoChannelEnum._(String name) : super(name);

  static BuiltSet<CostApprovalRequestDtoChannelEnum> get values =>
      _$costApprovalRequestDtoChannelEnumValues;
  static CostApprovalRequestDtoChannelEnum valueOf(String name) =>
      _$costApprovalRequestDtoChannelEnumValueOf(name);
}
