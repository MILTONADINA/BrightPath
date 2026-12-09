//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_adjustments_ledger_entry_dto.dart';
import 'package:brightpath_api/src/model/finance_adjustments_money_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_correction_detail_dto.g.dart';

/// FinanceAdjustmentsCorrectionDetailDto
///
/// Properties:
/// * [id]
/// * [sourceId]
/// * [priorCorrectionId]
/// * [kind]
/// * [money]
/// * [baseVersion]
/// * [state]
/// * [entries]
/// * [preparedBy]
/// * [decidedBy]
/// * [replayed]
/// * [reason]
/// * [evidenceRef] - Opaque evidence reference
/// * [destinationRef] - Refund destination reference
/// * [createdAt]
/// * [decidedAt]
/// * [decisionNote]
/// * [sourceRemaining] - Source value still correctable now
/// * [sourceVersion] - Source version now; differs from base_version when the base is stale
/// * [callerIsPreparer] - True when the caller prepared it (and so cannot decide it)
@BuiltValue()
abstract class FinanceAdjustmentsCorrectionDetailDto
    implements
        Built<
          FinanceAdjustmentsCorrectionDetailDto,
          FinanceAdjustmentsCorrectionDetailDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'source_id')
  String get sourceId;

  @BuiltValueField(wireName: r'prior_correction_id')
  String? get priorCorrectionId;

  @BuiltValueField(wireName: r'kind')
  FinanceAdjustmentsCorrectionDetailDtoKindEnum get kind;
  // enum kindEnum {  reversal,  refund,  credit,  waiver,  write_off,  };

  @BuiltValueField(wireName: r'money')
  FinanceAdjustmentsMoneyDto get money;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'state')
  FinanceAdjustmentsCorrectionDetailDtoStateEnum get state;
  // enum stateEnum {  pending_approval,  approved,  refused,  };

  @BuiltValueField(wireName: r'entries')
  BuiltList<FinanceAdjustmentsLedgerEntryDto> get entries;

  @BuiltValueField(wireName: r'prepared_by')
  String get preparedBy;

  @BuiltValueField(wireName: r'decided_by')
  String? get decidedBy;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Opaque evidence reference
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  /// Refund destination reference
  @BuiltValueField(wireName: r'destination_ref')
  String? get destinationRef;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'decided_at')
  DateTime? get decidedAt;

  @BuiltValueField(wireName: r'decision_note')
  String? get decisionNote;

  /// Source value still correctable now
  @BuiltValueField(wireName: r'source_remaining')
  FinanceAdjustmentsMoneyDto get sourceRemaining;

  /// Source version now; differs from base_version when the base is stale
  @BuiltValueField(wireName: r'source_version')
  num get sourceVersion;

  /// True when the caller prepared it (and so cannot decide it)
  @BuiltValueField(wireName: r'caller_is_preparer')
  bool get callerIsPreparer;

  FinanceAdjustmentsCorrectionDetailDto._();

  factory FinanceAdjustmentsCorrectionDetailDto([
    void updates(FinanceAdjustmentsCorrectionDetailDtoBuilder b),
  ]) = _$FinanceAdjustmentsCorrectionDetailDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsCorrectionDetailDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsCorrectionDetailDto> get serializer =>
      _$FinanceAdjustmentsCorrectionDetailDtoSerializer();
}

class _$FinanceAdjustmentsCorrectionDetailDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsCorrectionDetailDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsCorrectionDetailDto,
    _$FinanceAdjustmentsCorrectionDetailDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsCorrectionDetailDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsCorrectionDetailDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'source_id';
    yield serializers.serialize(
      object.sourceId,
      specifiedType: const FullType(String),
    );
    yield r'prior_correction_id';
    yield object.priorCorrectionId == null
        ? null
        : serializers.serialize(
            object.priorCorrectionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        FinanceAdjustmentsCorrectionDetailDtoKindEnum,
      ),
    );
    yield r'money';
    yield serializers.serialize(
      object.money,
      specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        FinanceAdjustmentsCorrectionDetailDtoStateEnum,
      ),
    );
    yield r'entries';
    yield serializers.serialize(
      object.entries,
      specifiedType: const FullType(BuiltList, [
        FullType(FinanceAdjustmentsLedgerEntryDto),
      ]),
    );
    yield r'prepared_by';
    yield serializers.serialize(
      object.preparedBy,
      specifiedType: const FullType(String),
    );
    yield r'decided_by';
    yield object.decidedBy == null
        ? null
        : serializers.serialize(
            object.decidedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'destination_ref';
    yield object.destinationRef == null
        ? null
        : serializers.serialize(
            object.destinationRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'decided_at';
    yield object.decidedAt == null
        ? null
        : serializers.serialize(
            object.decidedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'decision_note';
    yield object.decisionNote == null
        ? null
        : serializers.serialize(
            object.decisionNote,
            specifiedType: const FullType.nullable(String),
          );
    yield r'source_remaining';
    yield serializers.serialize(
      object.sourceRemaining,
      specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
    );
    yield r'source_version';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(num),
    );
    yield r'caller_is_preparer';
    yield serializers.serialize(
      object.callerIsPreparer,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsCorrectionDetailDto object, {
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
    required FinanceAdjustmentsCorrectionDetailDtoBuilder result,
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
        case r'source_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceId = valueDes;
          break;
        case r'prior_correction_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.priorCorrectionId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsCorrectionDetailDtoKindEnum,
                    ),
                  )
                  as FinanceAdjustmentsCorrectionDetailDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'money':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
                  )
                  as FinanceAdjustmentsMoneyDto;
          result.money.replace(valueDes);
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsCorrectionDetailDtoStateEnum,
                    ),
                  )
                  as FinanceAdjustmentsCorrectionDetailDtoStateEnum;
          result.state = valueDes;
          break;
        case r'entries':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(FinanceAdjustmentsLedgerEntryDto),
                    ]),
                  )
                  as BuiltList<FinanceAdjustmentsLedgerEntryDto>;
          result.entries.replace(valueDes);
          break;
        case r'prepared_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.preparedBy = valueDes;
          break;
        case r'decided_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decidedBy = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        case r'destination_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.destinationRef = valueDes;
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
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.decidedAt = valueDes;
          break;
        case r'decision_note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.decisionNote = valueDes;
          break;
        case r'source_remaining':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
                  )
                  as FinanceAdjustmentsMoneyDto;
          result.sourceRemaining.replace(valueDes);
          break;
        case r'source_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sourceVersion = valueDes;
          break;
        case r'caller_is_preparer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.callerIsPreparer = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsCorrectionDetailDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsCorrectionDetailDtoBuilder();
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

class FinanceAdjustmentsCorrectionDetailDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reversal')
  static const FinanceAdjustmentsCorrectionDetailDtoKindEnum reversal =
      _$financeAdjustmentsCorrectionDetailDtoKindEnum_reversal;
  @BuiltValueEnumConst(wireName: r'refund')
  static const FinanceAdjustmentsCorrectionDetailDtoKindEnum refund =
      _$financeAdjustmentsCorrectionDetailDtoKindEnum_refund;
  @BuiltValueEnumConst(wireName: r'credit')
  static const FinanceAdjustmentsCorrectionDetailDtoKindEnum credit =
      _$financeAdjustmentsCorrectionDetailDtoKindEnum_credit;
  @BuiltValueEnumConst(wireName: r'waiver')
  static const FinanceAdjustmentsCorrectionDetailDtoKindEnum waiver =
      _$financeAdjustmentsCorrectionDetailDtoKindEnum_waiver;
  @BuiltValueEnumConst(wireName: r'write_off')
  static const FinanceAdjustmentsCorrectionDetailDtoKindEnum writeOff =
      _$financeAdjustmentsCorrectionDetailDtoKindEnum_writeOff;

  static Serializer<FinanceAdjustmentsCorrectionDetailDtoKindEnum>
  get serializer => _$financeAdjustmentsCorrectionDetailDtoKindEnumSerializer;

  const FinanceAdjustmentsCorrectionDetailDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsCorrectionDetailDtoKindEnum> get values =>
      _$financeAdjustmentsCorrectionDetailDtoKindEnumValues;
  static FinanceAdjustmentsCorrectionDetailDtoKindEnum valueOf(String name) =>
      _$financeAdjustmentsCorrectionDetailDtoKindEnumValueOf(name);
}

class FinanceAdjustmentsCorrectionDetailDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending_approval')
  static const FinanceAdjustmentsCorrectionDetailDtoStateEnum pendingApproval =
      _$financeAdjustmentsCorrectionDetailDtoStateEnum_pendingApproval;
  @BuiltValueEnumConst(wireName: r'approved')
  static const FinanceAdjustmentsCorrectionDetailDtoStateEnum approved =
      _$financeAdjustmentsCorrectionDetailDtoStateEnum_approved;
  @BuiltValueEnumConst(wireName: r'refused')
  static const FinanceAdjustmentsCorrectionDetailDtoStateEnum refused =
      _$financeAdjustmentsCorrectionDetailDtoStateEnum_refused;

  static Serializer<FinanceAdjustmentsCorrectionDetailDtoStateEnum>
  get serializer => _$financeAdjustmentsCorrectionDetailDtoStateEnumSerializer;

  const FinanceAdjustmentsCorrectionDetailDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsCorrectionDetailDtoStateEnum> get values =>
      _$financeAdjustmentsCorrectionDetailDtoStateEnumValues;
  static FinanceAdjustmentsCorrectionDetailDtoStateEnum valueOf(String name) =>
      _$financeAdjustmentsCorrectionDetailDtoStateEnumValueOf(name);
}
