//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_adjustments_money_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_correction_summary_dto.g.dart';

/// FinanceAdjustmentsCorrectionSummaryDto
///
/// Properties:
/// * [id]
/// * [sourceId]
/// * [kind]
/// * [money]
/// * [state]
/// * [preparedBy]
/// * [callerIsPreparer] - True when the caller prepared it (and so cannot decide it)
/// * [createdAt]
@BuiltValue()
abstract class FinanceAdjustmentsCorrectionSummaryDto
    implements
        Built<
          FinanceAdjustmentsCorrectionSummaryDto,
          FinanceAdjustmentsCorrectionSummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'source_id')
  String get sourceId;

  @BuiltValueField(wireName: r'kind')
  FinanceAdjustmentsCorrectionSummaryDtoKindEnum get kind;
  // enum kindEnum {  reversal,  refund,  credit,  waiver,  write_off,  };

  @BuiltValueField(wireName: r'money')
  FinanceAdjustmentsMoneyDto get money;

  @BuiltValueField(wireName: r'state')
  FinanceAdjustmentsCorrectionSummaryDtoStateEnum get state;
  // enum stateEnum {  pending_approval,  approved,  refused,  };

  @BuiltValueField(wireName: r'prepared_by')
  String get preparedBy;

  /// True when the caller prepared it (and so cannot decide it)
  @BuiltValueField(wireName: r'caller_is_preparer')
  bool get callerIsPreparer;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  FinanceAdjustmentsCorrectionSummaryDto._();

  factory FinanceAdjustmentsCorrectionSummaryDto([
    void updates(FinanceAdjustmentsCorrectionSummaryDtoBuilder b),
  ]) = _$FinanceAdjustmentsCorrectionSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsCorrectionSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsCorrectionSummaryDto> get serializer =>
      _$FinanceAdjustmentsCorrectionSummaryDtoSerializer();
}

class _$FinanceAdjustmentsCorrectionSummaryDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsCorrectionSummaryDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsCorrectionSummaryDto,
    _$FinanceAdjustmentsCorrectionSummaryDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsCorrectionSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsCorrectionSummaryDto object, {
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
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        FinanceAdjustmentsCorrectionSummaryDtoKindEnum,
      ),
    );
    yield r'money';
    yield serializers.serialize(
      object.money,
      specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        FinanceAdjustmentsCorrectionSummaryDtoStateEnum,
      ),
    );
    yield r'prepared_by';
    yield serializers.serialize(
      object.preparedBy,
      specifiedType: const FullType(String),
    );
    yield r'caller_is_preparer';
    yield serializers.serialize(
      object.callerIsPreparer,
      specifiedType: const FullType(bool),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsCorrectionSummaryDto object, {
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
    required FinanceAdjustmentsCorrectionSummaryDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsCorrectionSummaryDtoKindEnum,
                    ),
                  )
                  as FinanceAdjustmentsCorrectionSummaryDtoKindEnum;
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsCorrectionSummaryDtoStateEnum,
                    ),
                  )
                  as FinanceAdjustmentsCorrectionSummaryDtoStateEnum;
          result.state = valueDes;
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
        case r'caller_is_preparer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.callerIsPreparer = valueDes;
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
  FinanceAdjustmentsCorrectionSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsCorrectionSummaryDtoBuilder();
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

class FinanceAdjustmentsCorrectionSummaryDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'reversal')
  static const FinanceAdjustmentsCorrectionSummaryDtoKindEnum reversal =
      _$financeAdjustmentsCorrectionSummaryDtoKindEnum_reversal;
  @BuiltValueEnumConst(wireName: r'refund')
  static const FinanceAdjustmentsCorrectionSummaryDtoKindEnum refund =
      _$financeAdjustmentsCorrectionSummaryDtoKindEnum_refund;
  @BuiltValueEnumConst(wireName: r'credit')
  static const FinanceAdjustmentsCorrectionSummaryDtoKindEnum credit =
      _$financeAdjustmentsCorrectionSummaryDtoKindEnum_credit;
  @BuiltValueEnumConst(wireName: r'waiver')
  static const FinanceAdjustmentsCorrectionSummaryDtoKindEnum waiver =
      _$financeAdjustmentsCorrectionSummaryDtoKindEnum_waiver;
  @BuiltValueEnumConst(wireName: r'write_off')
  static const FinanceAdjustmentsCorrectionSummaryDtoKindEnum writeOff =
      _$financeAdjustmentsCorrectionSummaryDtoKindEnum_writeOff;

  static Serializer<FinanceAdjustmentsCorrectionSummaryDtoKindEnum>
  get serializer => _$financeAdjustmentsCorrectionSummaryDtoKindEnumSerializer;

  const FinanceAdjustmentsCorrectionSummaryDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsCorrectionSummaryDtoKindEnum> get values =>
      _$financeAdjustmentsCorrectionSummaryDtoKindEnumValues;
  static FinanceAdjustmentsCorrectionSummaryDtoKindEnum valueOf(String name) =>
      _$financeAdjustmentsCorrectionSummaryDtoKindEnumValueOf(name);
}

class FinanceAdjustmentsCorrectionSummaryDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'pending_approval')
  static const FinanceAdjustmentsCorrectionSummaryDtoStateEnum pendingApproval =
      _$financeAdjustmentsCorrectionSummaryDtoStateEnum_pendingApproval;
  @BuiltValueEnumConst(wireName: r'approved')
  static const FinanceAdjustmentsCorrectionSummaryDtoStateEnum approved =
      _$financeAdjustmentsCorrectionSummaryDtoStateEnum_approved;
  @BuiltValueEnumConst(wireName: r'refused')
  static const FinanceAdjustmentsCorrectionSummaryDtoStateEnum refused =
      _$financeAdjustmentsCorrectionSummaryDtoStateEnum_refused;

  static Serializer<FinanceAdjustmentsCorrectionSummaryDtoStateEnum>
  get serializer => _$financeAdjustmentsCorrectionSummaryDtoStateEnumSerializer;

  const FinanceAdjustmentsCorrectionSummaryDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsCorrectionSummaryDtoStateEnum> get values =>
      _$financeAdjustmentsCorrectionSummaryDtoStateEnumValues;
  static FinanceAdjustmentsCorrectionSummaryDtoStateEnum valueOf(String name) =>
      _$financeAdjustmentsCorrectionSummaryDtoStateEnumValueOf(name);
}
