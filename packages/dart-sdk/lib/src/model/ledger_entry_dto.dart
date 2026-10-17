//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ledger_entry_dto.g.dart';

/// LedgerEntryDto
///
/// Properties:
/// * [leaveType]
/// * [entryType]
/// * [days] - Signed exact decimal days, e.g. \"21.00\" or \"-1.50\"
/// * [effectiveOn] - Day the entry takes effect
/// * [policyVersionId]
/// * [reason]
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class LedgerEntryDto
    implements Built<LedgerEntryDto, LedgerEntryDtoBuilder> {
  @BuiltValueField(wireName: r'leave_type')
  String get leaveType;

  @BuiltValueField(wireName: r'entry_type')
  LedgerEntryDtoEntryTypeEnum get entryType;
  // enum entryTypeEnum {  ACCRUAL,  ADJUSTMENT,  EXPIRY,  };

  /// Signed exact decimal days, e.g. \"21.00\" or \"-1.50\"
  @BuiltValueField(wireName: r'days')
  String get days;

  /// Day the entry takes effect
  @BuiltValueField(wireName: r'effective_on')
  String get effectiveOn;

  @BuiltValueField(wireName: r'policy_version_id')
  String? get policyVersionId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LedgerEntryDto._();

  factory LedgerEntryDto([void updates(LedgerEntryDtoBuilder b)]) =
      _$LedgerEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LedgerEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LedgerEntryDto> get serializer =>
      _$LedgerEntryDtoSerializer();
}

class _$LedgerEntryDtoSerializer
    implements PrimitiveSerializer<LedgerEntryDto> {
  @override
  final Iterable<Type> types = const [LedgerEntryDto, _$LedgerEntryDto];

  @override
  final String wireName = r'LedgerEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LedgerEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'leave_type';
    yield serializers.serialize(
      object.leaveType,
      specifiedType: const FullType(String),
    );
    yield r'entry_type';
    yield serializers.serialize(
      object.entryType,
      specifiedType: const FullType(LedgerEntryDtoEntryTypeEnum),
    );
    yield r'days';
    yield serializers.serialize(
      object.days,
      specifiedType: const FullType(String),
    );
    yield r'effective_on';
    yield serializers.serialize(
      object.effectiveOn,
      specifiedType: const FullType(String),
    );
    if (object.policyVersionId != null) {
      yield r'policy_version_id';
      yield serializers.serialize(
        object.policyVersionId,
        specifiedType: const FullType(String),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LedgerEntryDto object, {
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
    required LedgerEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'leave_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.leaveType = valueDes;
          break;
        case r'entry_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(LedgerEntryDtoEntryTypeEnum),
          ) as LedgerEntryDtoEntryTypeEnum;
          result.entryType = valueDes;
          break;
        case r'days':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.days = valueDes;
          break;
        case r'effective_on':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveOn = valueDes;
          break;
        case r'policy_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyVersionId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LedgerEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LedgerEntryDtoBuilder();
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

class LedgerEntryDtoEntryTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCRUAL')
  static const LedgerEntryDtoEntryTypeEnum ACCRUAL =
      _$ledgerEntryDtoEntryTypeEnum_ACCRUAL;
  @BuiltValueEnumConst(wireName: r'ADJUSTMENT')
  static const LedgerEntryDtoEntryTypeEnum ADJUSTMENT =
      _$ledgerEntryDtoEntryTypeEnum_ADJUSTMENT;
  @BuiltValueEnumConst(wireName: r'EXPIRY')
  static const LedgerEntryDtoEntryTypeEnum EXPIRY =
      _$ledgerEntryDtoEntryTypeEnum_EXPIRY;

  static Serializer<LedgerEntryDtoEntryTypeEnum> get serializer =>
      _$ledgerEntryDtoEntryTypeEnumSerializer;

  const LedgerEntryDtoEntryTypeEnum._(String name) : super(name);

  static BuiltSet<LedgerEntryDtoEntryTypeEnum> get values =>
      _$ledgerEntryDtoEntryTypeEnumValues;
  static LedgerEntryDtoEntryTypeEnum valueOf(String name) =>
      _$ledgerEntryDtoEntryTypeEnumValueOf(name);
}
