//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_collection_provider_intent_response_dto.g.dart';

/// FinanceCollectionProviderIntentResponseDto
///
/// Properties:
/// * [id]
/// * [intentId]
/// * [effectId] - Server-issued effect id
/// * [catalogueOperationId]
/// * [invoiceId]
/// * [state] - reserved and indeterminate keep the reservation; only an authenticated settlement fact yields settled
/// * [reservedAmount] - Server-derived reserved amount (exact decimal string)
/// * [currency]
/// * [evidenceConflict] - Visible dispute marker when evidence conflicts
/// * [version]
@BuiltValue()
abstract class FinanceCollectionProviderIntentResponseDto
    implements
        Built<
          FinanceCollectionProviderIntentResponseDto,
          FinanceCollectionProviderIntentResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Server-issued effect id
  @BuiltValueField(wireName: r'effect_id')
  String get effectId;

  @BuiltValueField(wireName: r'catalogue_operation_id')
  String get catalogueOperationId;

  @BuiltValueField(wireName: r'invoice_id')
  String get invoiceId;

  /// reserved and indeterminate keep the reservation; only an authenticated settlement fact yields settled
  @BuiltValueField(wireName: r'state')
  FinanceCollectionProviderIntentResponseDtoStateEnum get state;
  // enum stateEnum {  reserved,  indeterminate,  settled,  failed,  };

  /// Server-derived reserved amount (exact decimal string)
  @BuiltValueField(wireName: r'reserved_amount')
  String get reservedAmount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Visible dispute marker when evidence conflicts
  @BuiltValueField(wireName: r'evidence_conflict')
  FinanceCollectionProviderIntentResponseDtoEvidenceConflictEnum?
  get evidenceConflict;
  // enum evidenceConflictEnum {  contradictory_evidence,  wrong_account_evidence,  amount_or_currency_mismatch,  late_success_after_failure,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  FinanceCollectionProviderIntentResponseDto._();

  factory FinanceCollectionProviderIntentResponseDto([
    void updates(FinanceCollectionProviderIntentResponseDtoBuilder b),
  ]) = _$FinanceCollectionProviderIntentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceCollectionProviderIntentResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceCollectionProviderIntentResponseDto>
  get serializer => _$FinanceCollectionProviderIntentResponseDtoSerializer();
}

class _$FinanceCollectionProviderIntentResponseDtoSerializer
    implements PrimitiveSerializer<FinanceCollectionProviderIntentResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceCollectionProviderIntentResponseDto,
    _$FinanceCollectionProviderIntentResponseDto,
  ];

  @override
  final String wireName = r'FinanceCollectionProviderIntentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceCollectionProviderIntentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'effect_id';
    yield serializers.serialize(
      object.effectId,
      specifiedType: const FullType(String),
    );
    yield r'catalogue_operation_id';
    yield serializers.serialize(
      object.catalogueOperationId,
      specifiedType: const FullType(String),
    );
    yield r'invoice_id';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        FinanceCollectionProviderIntentResponseDtoStateEnum,
      ),
    );
    yield r'reserved_amount';
    yield serializers.serialize(
      object.reservedAmount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    if (object.evidenceConflict != null) {
      yield r'evidence_conflict';
      yield serializers.serialize(
        object.evidenceConflict,
        specifiedType: const FullType.nullable(
          FinanceCollectionProviderIntentResponseDtoEvidenceConflictEnum,
        ),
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
    FinanceCollectionProviderIntentResponseDto object, {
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
    required FinanceCollectionProviderIntentResponseDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        case r'catalogue_operation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.catalogueOperationId = valueDes;
          break;
        case r'invoice_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceCollectionProviderIntentResponseDtoStateEnum,
                    ),
                  )
                  as FinanceCollectionProviderIntentResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'reserved_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reservedAmount = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'evidence_conflict':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      FinanceCollectionProviderIntentResponseDtoEvidenceConflictEnum,
                    ),
                  )
                  as FinanceCollectionProviderIntentResponseDtoEvidenceConflictEnum?;
          if (valueDes == null) continue;
          result.evidenceConflict = valueDes;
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
  FinanceCollectionProviderIntentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceCollectionProviderIntentResponseDtoBuilder();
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

class FinanceCollectionProviderIntentResponseDtoStateEnum extends EnumClass {
  /// reserved and indeterminate keep the reservation; only an authenticated settlement fact yields settled
  @BuiltValueEnumConst(wireName: r'reserved')
  static const FinanceCollectionProviderIntentResponseDtoStateEnum reserved =
      _$financeCollectionProviderIntentResponseDtoStateEnum_reserved;

  /// reserved and indeterminate keep the reservation; only an authenticated settlement fact yields settled
  @BuiltValueEnumConst(wireName: r'indeterminate')
  static const FinanceCollectionProviderIntentResponseDtoStateEnum
  indeterminate =
      _$financeCollectionProviderIntentResponseDtoStateEnum_indeterminate;

  /// reserved and indeterminate keep the reservation; only an authenticated settlement fact yields settled
  @BuiltValueEnumConst(wireName: r'settled')
  static const FinanceCollectionProviderIntentResponseDtoStateEnum settled =
      _$financeCollectionProviderIntentResponseDtoStateEnum_settled;

  /// reserved and indeterminate keep the reservation; only an authenticated settlement fact yields settled
  @BuiltValueEnumConst(wireName: r'failed')
  static const FinanceCollectionProviderIntentResponseDtoStateEnum failed =
      _$financeCollectionProviderIntentResponseDtoStateEnum_failed;

  static Serializer<FinanceCollectionProviderIntentResponseDtoStateEnum>
  get serializer =>
      _$financeCollectionProviderIntentResponseDtoStateEnumSerializer;

  const FinanceCollectionProviderIntentResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<FinanceCollectionProviderIntentResponseDtoStateEnum>
  get values => _$financeCollectionProviderIntentResponseDtoStateEnumValues;
  static FinanceCollectionProviderIntentResponseDtoStateEnum valueOf(
    String name,
  ) => _$financeCollectionProviderIntentResponseDtoStateEnumValueOf(name);
}

class FinanceCollectionProviderIntentResponseDtoEvidenceConflictEnum
    extends EnumClass {
  /// Visible dispute marker when evidence conflicts
  @BuiltValueEnumConst(wireName: r'contradictory_evidence')
  static const FinanceCollectionProviderIntentResponseDtoEvidenceConflictEnum
  contradictoryEvidence =
      _$financeCollectionProviderIntentResponseDtoEvidenceConflictEnum_contradictoryEvidence;

  /// Visible dispute marker when evidence conflicts
  @BuiltValueEnumConst(wireName: r'wrong_account_evidence')
  static const FinanceCollectionProviderIntentResponseDtoEvidenceConflictEnum
  wrongAccountEvidence =
      _$financeCollectionProviderIntentResponseDtoEvidenceConflictEnum_wrongAccountEvidence;

  /// Visible dispute marker when evidence conflicts
  @BuiltValueEnumConst(wireName: r'amount_or_currency_mismatch')
  static const FinanceCollectionProviderIntentResponseDtoEvidenceConflictEnum
  amountOrCurrencyMismatch =
      _$financeCollectionProviderIntentResponseDtoEvidenceConflictEnum_amountOrCurrencyMismatch;

  /// Visible dispute marker when evidence conflicts
  @BuiltValueEnumConst(wireName: r'late_success_after_failure')
  static const FinanceCollectionProviderIntentResponseDtoEvidenceConflictEnum
  lateSuccessAfterFailure =
      _$financeCollectionProviderIntentResponseDtoEvidenceConflictEnum_lateSuccessAfterFailure;

  static Serializer<
    FinanceCollectionProviderIntentResponseDtoEvidenceConflictEnum
  >
  get serializer =>
      _$financeCollectionProviderIntentResponseDtoEvidenceConflictEnumSerializer;

  const FinanceCollectionProviderIntentResponseDtoEvidenceConflictEnum._(
    String name,
  ) : super(name);

  static BuiltSet<
    FinanceCollectionProviderIntentResponseDtoEvidenceConflictEnum
  >
  get values =>
      _$financeCollectionProviderIntentResponseDtoEvidenceConflictEnumValues;
  static FinanceCollectionProviderIntentResponseDtoEvidenceConflictEnum valueOf(
    String name,
  ) => _$financeCollectionProviderIntentResponseDtoEvidenceConflictEnumValueOf(
    name,
  );
}
