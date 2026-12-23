//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cost_approval_revoke_dto.g.dart';

/// CostApprovalRevokeDto
///
/// Properties:
/// * [intentId] - Replay key; the same request applies once
/// * [reason]
/// * [evidenceRef]
/// * [provenance]
/// * [expectedVersion] - Latest version seen (0: none)
/// * [purpose]
/// * [channel]
@BuiltValue()
abstract class CostApprovalRevokeDto
    implements Built<CostApprovalRevokeDto, CostApprovalRevokeDtoBuilder> {
  /// Replay key; the same request applies once
  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'provenance')
  String get provenance;

  /// Latest version seen (0: none)
  @BuiltValueField(wireName: r'expectedVersion')
  num get expectedVersion;

  @BuiltValueField(wireName: r'purpose')
  CostApprovalRevokeDtoPurposeEnum get purpose;
  // enum purposeEnum {  NEWSLETTER,  EVENT_REMINDER,  EMERGENCY,  FUNDRAISING,  };

  @BuiltValueField(wireName: r'channel')
  CostApprovalRevokeDtoChannelEnum get channel;
  // enum channelEnum {  SMS,  WHATSAPP,  };

  CostApprovalRevokeDto._();

  factory CostApprovalRevokeDto(
      [void updates(CostApprovalRevokeDtoBuilder b)]) = _$CostApprovalRevokeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CostApprovalRevokeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CostApprovalRevokeDto> get serializer =>
      _$CostApprovalRevokeDtoSerializer();
}

class _$CostApprovalRevokeDtoSerializer
    implements PrimitiveSerializer<CostApprovalRevokeDto> {
  @override
  final Iterable<Type> types = const [
    CostApprovalRevokeDto,
    _$CostApprovalRevokeDto
  ];

  @override
  final String wireName = r'CostApprovalRevokeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CostApprovalRevokeDto object, {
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
    yield r'expectedVersion';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(CostApprovalRevokeDtoPurposeEnum),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(CostApprovalRevokeDtoChannelEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CostApprovalRevokeDto object, {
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
    required CostApprovalRevokeDtoBuilder result,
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
        case r'expectedVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CostApprovalRevokeDtoPurposeEnum),
          ) as CostApprovalRevokeDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'channel':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CostApprovalRevokeDtoChannelEnum),
          ) as CostApprovalRevokeDtoChannelEnum;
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
  CostApprovalRevokeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CostApprovalRevokeDtoBuilder();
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

class CostApprovalRevokeDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NEWSLETTER')
  static const CostApprovalRevokeDtoPurposeEnum NEWSLETTER =
      _$costApprovalRevokeDtoPurposeEnum_NEWSLETTER;
  @BuiltValueEnumConst(wireName: r'EVENT_REMINDER')
  static const CostApprovalRevokeDtoPurposeEnum EVENT_REMINDER =
      _$costApprovalRevokeDtoPurposeEnum_EVENT_REMINDER;
  @BuiltValueEnumConst(wireName: r'EMERGENCY')
  static const CostApprovalRevokeDtoPurposeEnum EMERGENCY =
      _$costApprovalRevokeDtoPurposeEnum_EMERGENCY;
  @BuiltValueEnumConst(wireName: r'FUNDRAISING')
  static const CostApprovalRevokeDtoPurposeEnum FUNDRAISING =
      _$costApprovalRevokeDtoPurposeEnum_FUNDRAISING;

  static Serializer<CostApprovalRevokeDtoPurposeEnum> get serializer =>
      _$costApprovalRevokeDtoPurposeEnumSerializer;

  const CostApprovalRevokeDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CostApprovalRevokeDtoPurposeEnum> get values =>
      _$costApprovalRevokeDtoPurposeEnumValues;
  static CostApprovalRevokeDtoPurposeEnum valueOf(String name) =>
      _$costApprovalRevokeDtoPurposeEnumValueOf(name);
}

class CostApprovalRevokeDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SMS')
  static const CostApprovalRevokeDtoChannelEnum SMS =
      _$costApprovalRevokeDtoChannelEnum_SMS;
  @BuiltValueEnumConst(wireName: r'WHATSAPP')
  static const CostApprovalRevokeDtoChannelEnum WHATSAPP =
      _$costApprovalRevokeDtoChannelEnum_WHATSAPP;

  static Serializer<CostApprovalRevokeDtoChannelEnum> get serializer =>
      _$costApprovalRevokeDtoChannelEnumSerializer;

  const CostApprovalRevokeDtoChannelEnum._(String name) : super(name);

  static BuiltSet<CostApprovalRevokeDtoChannelEnum> get values =>
      _$costApprovalRevokeDtoChannelEnumValues;
  static CostApprovalRevokeDtoChannelEnum valueOf(String name) =>
      _$costApprovalRevokeDtoChannelEnumValueOf(name);
}
