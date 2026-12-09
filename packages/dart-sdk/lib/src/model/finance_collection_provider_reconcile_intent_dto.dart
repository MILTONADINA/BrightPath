//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/finance_collection_provider_reconcile_money_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_collection_provider_reconcile_intent_dto.g.dart';

/// FinanceCollectionProviderReconcileIntentDto
///
/// Properties:
/// * [id]
/// * [effectId] - Server-issued effect id
/// * [state] - reserved and indeterminate keep the reservation; only an authenticated settlement fact yields settled
/// * [reserved]
/// * [ledgerSettlementId] - Settlement fact id; present only when one exists
/// * [evidenceConflict] - Visible quarantine marker when evidence conflicts
/// * [createdAt]
/// * [lastCheckedAt] - Last reconciliation check of this intent
/// * [version]
@BuiltValue()
abstract class FinanceCollectionProviderReconcileIntentDto
    implements
        Built<
          FinanceCollectionProviderReconcileIntentDto,
          FinanceCollectionProviderReconcileIntentDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Server-issued effect id
  @BuiltValueField(wireName: r'effect_id')
  String get effectId;

  /// reserved and indeterminate keep the reservation; only an authenticated settlement fact yields settled
  @BuiltValueField(wireName: r'state')
  FinanceCollectionProviderReconcileIntentDtoStateEnum get state;
  // enum stateEnum {  reserved,  indeterminate,  settled,  failed,  };

  @BuiltValueField(wireName: r'reserved')
  FinanceCollectionProviderReconcileMoneyDto get reserved;

  /// Settlement fact id; present only when one exists
  @BuiltValueField(wireName: r'ledger_settlement_id')
  String? get ledgerSettlementId;

  /// Visible quarantine marker when evidence conflicts
  @BuiltValueField(wireName: r'evidence_conflict')
  FinanceCollectionProviderReconcileIntentDtoEvidenceConflictEnum?
  get evidenceConflict;
  // enum evidenceConflictEnum {  contradictory_evidence,  wrong_account_evidence,  amount_or_currency_mismatch,  late_success_after_failure,  };

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// Last reconciliation check of this intent
  @BuiltValueField(wireName: r'last_checked_at')
  DateTime? get lastCheckedAt;

  @BuiltValueField(wireName: r'version')
  num get version;

  FinanceCollectionProviderReconcileIntentDto._();

  factory FinanceCollectionProviderReconcileIntentDto([
    void updates(FinanceCollectionProviderReconcileIntentDtoBuilder b),
  ]) = _$FinanceCollectionProviderReconcileIntentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceCollectionProviderReconcileIntentDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceCollectionProviderReconcileIntentDto>
  get serializer => _$FinanceCollectionProviderReconcileIntentDtoSerializer();
}

class _$FinanceCollectionProviderReconcileIntentDtoSerializer
    implements
        PrimitiveSerializer<FinanceCollectionProviderReconcileIntentDto> {
  @override
  final Iterable<Type> types = const [
    FinanceCollectionProviderReconcileIntentDto,
    _$FinanceCollectionProviderReconcileIntentDto,
  ];

  @override
  final String wireName = r'FinanceCollectionProviderReconcileIntentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceCollectionProviderReconcileIntentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'effect_id';
    yield serializers.serialize(
      object.effectId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        FinanceCollectionProviderReconcileIntentDtoStateEnum,
      ),
    );
    yield r'reserved';
    yield serializers.serialize(
      object.reserved,
      specifiedType: const FullType(FinanceCollectionProviderReconcileMoneyDto),
    );
    if (object.ledgerSettlementId != null) {
      yield r'ledger_settlement_id';
      yield serializers.serialize(
        object.ledgerSettlementId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.evidenceConflict != null) {
      yield r'evidence_conflict';
      yield serializers.serialize(
        object.evidenceConflict,
        specifiedType: const FullType.nullable(
          FinanceCollectionProviderReconcileIntentDtoEvidenceConflictEnum,
        ),
      );
    }
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.lastCheckedAt != null) {
      yield r'last_checked_at';
      yield serializers.serialize(
        object.lastCheckedAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceCollectionProviderReconcileIntentDto object, {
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
    required FinanceCollectionProviderReconcileIntentDtoBuilder result,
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
        case r'effect_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceCollectionProviderReconcileIntentDtoStateEnum,
                    ),
                  )
                  as FinanceCollectionProviderReconcileIntentDtoStateEnum;
          result.state = valueDes;
          break;
        case r'reserved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceCollectionProviderReconcileMoneyDto,
                    ),
                  )
                  as FinanceCollectionProviderReconcileMoneyDto;
          result.reserved.replace(valueDes);
          break;
        case r'ledger_settlement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.ledgerSettlementId = valueDes;
          break;
        case r'evidence_conflict':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      FinanceCollectionProviderReconcileIntentDtoEvidenceConflictEnum,
                    ),
                  )
                  as FinanceCollectionProviderReconcileIntentDtoEvidenceConflictEnum?;
          if (valueDes == null) continue;
          result.evidenceConflict = valueDes;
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
        case r'last_checked_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.lastCheckedAt = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceCollectionProviderReconcileIntentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceCollectionProviderReconcileIntentDtoBuilder();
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

class FinanceCollectionProviderReconcileIntentDtoStateEnum extends EnumClass {
  /// reserved and indeterminate keep the reservation; only an authenticated settlement fact yields settled
  @BuiltValueEnumConst(wireName: r'reserved')
  static const FinanceCollectionProviderReconcileIntentDtoStateEnum reserved =
      _$financeCollectionProviderReconcileIntentDtoStateEnum_reserved;

  /// reserved and indeterminate keep the reservation; only an authenticated settlement fact yields settled
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const FinanceCollectionProviderReconcileIntentDtoStateEnum
  indeterminate =
      _$financeCollectionProviderReconcileIntentDtoStateEnum_indeterminate;

  /// reserved and indeterminate keep the reservation; only an authenticated settlement fact yields settled
  @BuiltValueEnumConst(wireName: r'settled')
  static const FinanceCollectionProviderReconcileIntentDtoStateEnum settled =
      _$financeCollectionProviderReconcileIntentDtoStateEnum_settled;

  /// reserved and indeterminate keep the reservation; only an authenticated settlement fact yields settled
  @BuiltValueEnumConst(wireName: r'failed')
  static const FinanceCollectionProviderReconcileIntentDtoStateEnum failed =
      _$financeCollectionProviderReconcileIntentDtoStateEnum_failed;

  static Serializer<FinanceCollectionProviderReconcileIntentDtoStateEnum>
  get serializer =>
      _$financeCollectionProviderReconcileIntentDtoStateEnumSerializer;

  const FinanceCollectionProviderReconcileIntentDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<FinanceCollectionProviderReconcileIntentDtoStateEnum>
  get values => _$financeCollectionProviderReconcileIntentDtoStateEnumValues;
  static FinanceCollectionProviderReconcileIntentDtoStateEnum valueOf(
    String name,
  ) => _$financeCollectionProviderReconcileIntentDtoStateEnumValueOf(name);
}

class FinanceCollectionProviderReconcileIntentDtoEvidenceConflictEnum
    extends EnumClass {
  /// Visible quarantine marker when evidence conflicts
  @BuiltValueEnumConst(wireName: r'contradictory_evidence')
  static const FinanceCollectionProviderReconcileIntentDtoEvidenceConflictEnum
  contradictoryEvidence =
      _$financeCollectionProviderReconcileIntentDtoEvidenceConflictEnum_contradictoryEvidence;

  /// Visible quarantine marker when evidence conflicts
  @BuiltValueEnumConst(wireName: r'wrong_account_evidence')
  static const FinanceCollectionProviderReconcileIntentDtoEvidenceConflictEnum
  wrongAccountEvidence =
      _$financeCollectionProviderReconcileIntentDtoEvidenceConflictEnum_wrongAccountEvidence;

  /// Visible quarantine marker when evidence conflicts
  @BuiltValueEnumConst(wireName: r'amount_or_currency_mismatch')
  static const FinanceCollectionProviderReconcileIntentDtoEvidenceConflictEnum
  amountOrCurrencyMismatch =
      _$financeCollectionProviderReconcileIntentDtoEvidenceConflictEnum_amountOrCurrencyMismatch;

  /// Visible quarantine marker when evidence conflicts
  @BuiltValueEnumConst(wireName: r'late_success_after_failure')
  static const FinanceCollectionProviderReconcileIntentDtoEvidenceConflictEnum
  lateSuccessAfterFailure =
      _$financeCollectionProviderReconcileIntentDtoEvidenceConflictEnum_lateSuccessAfterFailure;

  static Serializer<
    FinanceCollectionProviderReconcileIntentDtoEvidenceConflictEnum
  >
  get serializer =>
      _$financeCollectionProviderReconcileIntentDtoEvidenceConflictEnumSerializer;

  const FinanceCollectionProviderReconcileIntentDtoEvidenceConflictEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    FinanceCollectionProviderReconcileIntentDtoEvidenceConflictEnum
  >
  get values =>
      _$financeCollectionProviderReconcileIntentDtoEvidenceConflictEnumValues;
  static FinanceCollectionProviderReconcileIntentDtoEvidenceConflictEnum
  valueOf(String name) =>
      _$financeCollectionProviderReconcileIntentDtoEvidenceConflictEnumValueOf(
        name,
      );
}
