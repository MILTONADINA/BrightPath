//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/finance_adjustments_money_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_adjustments_settlement_response_dto.g.dart';

/// FinanceAdjustmentsSettlementResponseDto
///
/// Properties:
/// * [id]
/// * [kind]
/// * [referenceNamespace]
/// * [reference]
/// * [studentId]
/// * [payerRef]
/// * [capturedOn]
/// * [money]
/// * [proposedObligationId]
/// * [unallocated] - Settled value not yet explicitly allocated
/// * [intentId]
/// * [replayed]
/// * [createdAt]
@BuiltValue()
abstract class FinanceAdjustmentsSettlementResponseDto
    implements
        Built<
          FinanceAdjustmentsSettlementResponseDto,
          FinanceAdjustmentsSettlementResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  FinanceAdjustmentsSettlementResponseDtoKindEnum get kind;
  // enum kindEnum {  cash,  bank,  };

  @BuiltValueField(wireName: r'reference_namespace')
  String get referenceNamespace;

  @BuiltValueField(wireName: r'reference')
  String get reference;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'payer_ref')
  String get payerRef;

  @BuiltValueField(wireName: r'captured_on')
  String get capturedOn;

  @BuiltValueField(wireName: r'money')
  FinanceAdjustmentsMoneyDto get money;

  @BuiltValueField(wireName: r'proposed_obligation_id')
  String? get proposedObligationId;

  /// Settled value not yet explicitly allocated
  @BuiltValueField(wireName: r'unallocated')
  FinanceAdjustmentsMoneyDto get unallocated;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  @BuiltValueField(wireName: r'created_at')
  String get createdAt;

  FinanceAdjustmentsSettlementResponseDto._();

  factory FinanceAdjustmentsSettlementResponseDto([
    void updates(FinanceAdjustmentsSettlementResponseDtoBuilder b),
  ]) = _$FinanceAdjustmentsSettlementResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceAdjustmentsSettlementResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceAdjustmentsSettlementResponseDto> get serializer =>
      _$FinanceAdjustmentsSettlementResponseDtoSerializer();
}

class _$FinanceAdjustmentsSettlementResponseDtoSerializer
    implements PrimitiveSerializer<FinanceAdjustmentsSettlementResponseDto> {
  @override
  final Iterable<Type> types = const [
    FinanceAdjustmentsSettlementResponseDto,
    _$FinanceAdjustmentsSettlementResponseDto,
  ];

  @override
  final String wireName = r'FinanceAdjustmentsSettlementResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceAdjustmentsSettlementResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        FinanceAdjustmentsSettlementResponseDtoKindEnum,
      ),
    );
    yield r'reference_namespace';
    yield serializers.serialize(
      object.referenceNamespace,
      specifiedType: const FullType(String),
    );
    yield r'reference';
    yield serializers.serialize(
      object.reference,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'payer_ref';
    yield serializers.serialize(
      object.payerRef,
      specifiedType: const FullType(String),
    );
    yield r'captured_on';
    yield serializers.serialize(
      object.capturedOn,
      specifiedType: const FullType(String),
    );
    yield r'money';
    yield serializers.serialize(
      object.money,
      specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
    );
    yield r'proposed_obligation_id';
    yield object.proposedObligationId == null
        ? null
        : serializers.serialize(
            object.proposedObligationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'unallocated';
    yield serializers.serialize(
      object.unallocated,
      specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceAdjustmentsSettlementResponseDto object, {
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
    required FinanceAdjustmentsSettlementResponseDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      FinanceAdjustmentsSettlementResponseDtoKindEnum,
                    ),
                  )
                  as FinanceAdjustmentsSettlementResponseDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'reference_namespace':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.referenceNamespace = valueDes;
          break;
        case r'reference':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reference = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'payer_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.payerRef = valueDes;
          break;
        case r'captured_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.capturedOn = valueDes;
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
        case r'proposed_obligation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.proposedObligationId = valueDes;
          break;
        case r'unallocated':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(FinanceAdjustmentsMoneyDto),
                  )
                  as FinanceAdjustmentsMoneyDto;
          result.unallocated.replace(valueDes);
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
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
  FinanceAdjustmentsSettlementResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceAdjustmentsSettlementResponseDtoBuilder();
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

class FinanceAdjustmentsSettlementResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'cash')
  static const FinanceAdjustmentsSettlementResponseDtoKindEnum cash =
      _$financeAdjustmentsSettlementResponseDtoKindEnum_cash;
  @BuiltValueEnumConst(wireName: r'bank')
  static const FinanceAdjustmentsSettlementResponseDtoKindEnum bank =
      _$financeAdjustmentsSettlementResponseDtoKindEnum_bank;

  static Serializer<FinanceAdjustmentsSettlementResponseDtoKindEnum>
  get serializer => _$financeAdjustmentsSettlementResponseDtoKindEnumSerializer;

  const FinanceAdjustmentsSettlementResponseDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<FinanceAdjustmentsSettlementResponseDtoKindEnum> get values =>
      _$financeAdjustmentsSettlementResponseDtoKindEnumValues;
  static FinanceAdjustmentsSettlementResponseDtoKindEnum valueOf(String name) =>
      _$financeAdjustmentsSettlementResponseDtoKindEnumValueOf(name);
}
