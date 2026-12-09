//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_reconciliation_dto.g.dart';

/// PayrollReconciliationDto
///
/// Properties:
/// * [reconciliationId] - Replay key (intent_id): the same reconciliation is recorded once
/// * [runId]
/// * [instructionId] - Instruction being reconciled
/// * [providerEvidenceId] - Authenticated payroll_provider_evidence row for this instruction; required for SETTLED or RETURNED
/// * [outcome]
@BuiltValue()
abstract class PayrollReconciliationDto
    implements
        Built<PayrollReconciliationDto, PayrollReconciliationDtoBuilder> {
  /// Replay key (intent_id): the same reconciliation is recorded once
  @BuiltValueField(wireName: r'reconciliationId')
  String get reconciliationId;

  @BuiltValueField(wireName: r'runId')
  String get runId;

  /// Instruction being reconciled
  @BuiltValueField(wireName: r'instructionId')
  String get instructionId;

  /// Authenticated payroll_provider_evidence row for this instruction; required for SETTLED or RETURNED
  @BuiltValueField(wireName: r'providerEvidenceId')
  String get providerEvidenceId;

  @BuiltValueField(wireName: r'outcome')
  PayrollReconciliationDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  SETTLED,  RETURNED,  };

  PayrollReconciliationDto._();

  factory PayrollReconciliationDto([
    void updates(PayrollReconciliationDtoBuilder b),
  ]) = _$PayrollReconciliationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollReconciliationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollReconciliationDto> get serializer =>
      _$PayrollReconciliationDtoSerializer();
}

class _$PayrollReconciliationDtoSerializer
    implements PrimitiveSerializer<PayrollReconciliationDto> {
  @override
  final Iterable<Type> types = const [
    PayrollReconciliationDto,
    _$PayrollReconciliationDto,
  ];

  @override
  final String wireName = r'PayrollReconciliationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollReconciliationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reconciliationId';
    yield serializers.serialize(
      object.reconciliationId,
      specifiedType: const FullType(String),
    );
    yield r'runId';
    yield serializers.serialize(
      object.runId,
      specifiedType: const FullType(String),
    );
    yield r'instructionId';
    yield serializers.serialize(
      object.instructionId,
      specifiedType: const FullType(String),
    );
    yield r'providerEvidenceId';
    yield serializers.serialize(
      object.providerEvidenceId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(PayrollReconciliationDtoOutcomeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollReconciliationDto object, {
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
    required PayrollReconciliationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reconciliationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reconciliationId = valueDes;
          break;
        case r'runId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.runId = valueDes;
          break;
        case r'instructionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.instructionId = valueDes;
          break;
        case r'providerEvidenceId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.providerEvidenceId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PayrollReconciliationDtoOutcomeEnum,
                    ),
                  )
                  as PayrollReconciliationDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollReconciliationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollReconciliationDtoBuilder();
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

class PayrollReconciliationDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SETTLED')
  static const PayrollReconciliationDtoOutcomeEnum SETTLED =
      _$payrollReconciliationDtoOutcomeEnum_SETTLED;
  @BuiltValueEnumConst(wireName: r'RETURNED')
  static const PayrollReconciliationDtoOutcomeEnum RETURNED =
      _$payrollReconciliationDtoOutcomeEnum_RETURNED;

  static Serializer<PayrollReconciliationDtoOutcomeEnum> get serializer =>
      _$payrollReconciliationDtoOutcomeEnumSerializer;

  const PayrollReconciliationDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<PayrollReconciliationDtoOutcomeEnum> get values =>
      _$payrollReconciliationDtoOutcomeEnumValues;
  static PayrollReconciliationDtoOutcomeEnum valueOf(String name) =>
      _$payrollReconciliationDtoOutcomeEnumValueOf(name);
}
