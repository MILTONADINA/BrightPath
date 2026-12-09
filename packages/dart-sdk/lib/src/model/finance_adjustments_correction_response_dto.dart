//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_adjustments_ledger_entry_dto.dart';
import 'package:brightpath_api/src/model/finance_adjustments_money_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_correction_response_dto.g.dart';

/// FinanceAdjustmentsCorrectionResponseDto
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
@BuiltValue()
abstract class FinanceAdjustmentsCorrectionResponseDto
    implements
        Built<
          FinanceAdjustmentsCorrectionResponseDto,
          FinanceAdjustmentsCorrectionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'source_id')
  String get sourceId;

  @BuiltValueField(wireName: r'prior_correction_id')
  String? get priorCorrectionId;

  @BuiltValueField(wireName: r'kind')
  FinanceAdjustmentsCorrectionResponseDtoKindEnum get kind;
  // enum kindEnum {  reversal,  refund,  credit,  waiver,  write_off,  };

  @BuiltValueField(wireName: r'money')
  FinanceAdjustmentsMoneyDto get money;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'state')
  FinanceAdjustmentsCorrectionResponseDtoStateEnum get state;
  // enum stateEnum {  pending_approval,  approved,  refused,  };

  @BuiltValueField(wireName: r'entries')
  BuiltList<FinanceAdjustmentsLedgerEntryDto> get entries;

  @BuiltValueField(wireName: r'prepared_by')
  String get preparedBy;

  @BuiltValueField(wireName: r'decided_by')
  String? get decidedBy;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  FinanceAdjustmentsCorrectionResponseDto._();

  factory FinanceAdjustmentsCorrectionResponseDto([
    void updates(FinanceAdjustmentsCorrectionResponseDtoBuilder b),
  ]) = _$FinanceAdjustmentsCorrectionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsCorrectionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsCorrectionResponseDto> get serializer =>
      _$FinanceAdjustmentsCorrectionResponseDtoSerializer();
}

class _$FinanceAdjustmentsCorrectionResponseDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsCorrectionResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsCorrectionResponseDto,
    _$FinanceAdjustmentsCorrectionResponseDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsCorrectionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsCorrectionResponseDto object, {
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
        FinanceAdjustmentsCorrectionResponseDtoKindEnum,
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
        FinanceAdjustmentsCorrectionResponseDtoStateEnum,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsCorrectionResponseDto object, {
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
    required FinanceAdjustmentsCorrectionResponseDtoBuilder result,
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
                      FinanceAdjustmentsCorrectionResponseDtoKindEnum,
                    ),
                  )
                  as FinanceAdjustmentsCorrectionResponseDtoKindEnum;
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
                      FinanceAdjustmentsCorrectionResponseDtoStateEnum,
                    ),
                  )
                  as FinanceAdjustmentsCorrectionResponseDtoStateEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceAdjustmentsCorrectionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsCorrectionResponseDtoBuilder();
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

class FinanceAdjustmentsCorrectionResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reversal')
  static const FinanceAdjustmentsCorrectionResponseDtoKindEnum reversal =
      _$financeAdjustmentsCorrectionResponseDtoKindEnum_reversal;
  @BuiltValueEnumConst(wireName: r'refund')
  static const FinanceAdjustmentsCorrectionResponseDtoKindEnum refund =
      _$financeAdjustmentsCorrectionResponseDtoKindEnum_refund;
  @BuiltValueEnumConst(wireName: r'credit')
  static const FinanceAdjustmentsCorrectionResponseDtoKindEnum credit =
      _$financeAdjustmentsCorrectionResponseDtoKindEnum_credit;
  @BuiltValueEnumConst(wireName: r'waiver')
  static const FinanceAdjustmentsCorrectionResponseDtoKindEnum waiver =
      _$financeAdjustmentsCorrectionResponseDtoKindEnum_waiver;
  @BuiltValueEnumConst(wireName: r'write_off')
  static const FinanceAdjustmentsCorrectionResponseDtoKindEnum writeOff =
      _$financeAdjustmentsCorrectionResponseDtoKindEnum_writeOff;

  static Serializer<FinanceAdjustmentsCorrectionResponseDtoKindEnum>
  get serializer => _$financeAdjustmentsCorrectionResponseDtoKindEnumSerializer;

  const FinanceAdjustmentsCorrectionResponseDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsCorrectionResponseDtoKindEnum> get values =>
      _$financeAdjustmentsCorrectionResponseDtoKindEnumValues;
  static FinanceAdjustmentsCorrectionResponseDtoKindEnum valueOf(String name) =>
      _$financeAdjustmentsCorrectionResponseDtoKindEnumValueOf(name);
}

class FinanceAdjustmentsCorrectionResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending_approval')
  static const FinanceAdjustmentsCorrectionResponseDtoStateEnum
  pendingApproval =
      _$financeAdjustmentsCorrectionResponseDtoStateEnum_pendingApproval;
  @BuiltValueEnumConst(wireName: r'approved')
  static const FinanceAdjustmentsCorrectionResponseDtoStateEnum approved =
      _$financeAdjustmentsCorrectionResponseDtoStateEnum_approved;
  @BuiltValueEnumConst(wireName: r'refused')
  static const FinanceAdjustmentsCorrectionResponseDtoStateEnum refused =
      _$financeAdjustmentsCorrectionResponseDtoStateEnum_refused;

  static Serializer<FinanceAdjustmentsCorrectionResponseDtoStateEnum>
  get serializer =>
      _$financeAdjustmentsCorrectionResponseDtoStateEnumSerializer;

  const FinanceAdjustmentsCorrectionResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsCorrectionResponseDtoStateEnum>
  get values => _$financeAdjustmentsCorrectionResponseDtoStateEnumValues;
  static FinanceAdjustmentsCorrectionResponseDtoStateEnum valueOf(
    String name,
  ) => _$financeAdjustmentsCorrectionResponseDtoStateEnumValueOf(name);
}
