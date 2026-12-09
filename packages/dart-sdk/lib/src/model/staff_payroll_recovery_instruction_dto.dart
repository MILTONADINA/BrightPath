//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_recovery_instruction_dto.g.dart';

/// StaffPayrollRecoveryInstructionDto
///
/// Properties:
/// * [instructionId]
/// * [employeeId]
/// * [amount] - Exact decimal string
/// * [currency]
/// * [state]
@BuiltValue()
abstract class StaffPayrollRecoveryInstructionDto
    implements
        Built<
          StaffPayrollRecoveryInstructionDto,
          StaffPayrollRecoveryInstructionDtoBuilder
        > {
  @BuiltValueField(wireName: r'instructionId')
  String get instructionId;

  @BuiltValueField(wireName: r'employeeId')
  String get employeeId;

  /// Exact decimal string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'state')
  StaffPayrollRecoveryInstructionDtoStateEnum get state;
  // enum stateEnum {  INSTRUCTED,  INDETERMINATE,  ACCEPTED,  SETTLED,  RETURNED,  UNRESOLVED,  };

  StaffPayrollRecoveryInstructionDto._();

  factory StaffPayrollRecoveryInstructionDto([
    void updates(StaffPayrollRecoveryInstructionDtoBuilder b),
  ]) = _$StaffPayrollRecoveryInstructionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollRecoveryInstructionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollRecoveryInstructionDto> get serializer =>
      _$StaffPayrollRecoveryInstructionDtoSerializer();
}

class _$StaffPayrollRecoveryInstructionDtoSerializer
    implements PrimitiveSerializer<StaffPayrollRecoveryInstructionDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollRecoveryInstructionDto,
    _$StaffPayrollRecoveryInstructionDto,
  ];

  @override
  final String wireName = r'StaffPayrollRecoveryInstructionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollRecoveryInstructionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'instructionId';
    yield serializers.serialize(
      object.instructionId,
      specifiedType: const FullType(String),
    );
    yield r'employeeId';
    yield serializers.serialize(
      object.employeeId,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        StaffPayrollRecoveryInstructionDtoStateEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollRecoveryInstructionDto object, {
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
    required StaffPayrollRecoveryInstructionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'instructionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.instructionId = valueDes;
          break;
        case r'employeeId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employeeId = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollRecoveryInstructionDtoStateEnum,
                    ),
                  )
                  as StaffPayrollRecoveryInstructionDtoStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollRecoveryInstructionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollRecoveryInstructionDtoBuilder();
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

class StaffPayrollRecoveryInstructionDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'INSTRUCTED')
  static const StaffPayrollRecoveryInstructionDtoStateEnum INSTRUCTED =
      _$staffPayrollRecoveryInstructionDtoStateEnum_INSTRUCTED;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const StaffPayrollRecoveryInstructionDtoStateEnum INDETERMINATE =
      _$staffPayrollRecoveryInstructionDtoStateEnum_INDETERMINATE;
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const StaffPayrollRecoveryInstructionDtoStateEnum ACCEPTED =
      _$staffPayrollRecoveryInstructionDtoStateEnum_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'SETTLED')
  static const StaffPayrollRecoveryInstructionDtoStateEnum SETTLED =
      _$staffPayrollRecoveryInstructionDtoStateEnum_SETTLED;
  @BuiltValueEnumConst(wireName: r'RETURNED')
  static const StaffPayrollRecoveryInstructionDtoStateEnum RETURNED =
      _$staffPayrollRecoveryInstructionDtoStateEnum_RETURNED;
  @BuiltValueEnumConst(wireName: r'UNRESOLVED')
  static const StaffPayrollRecoveryInstructionDtoStateEnum UNRESOLVED =
      _$staffPayrollRecoveryInstructionDtoStateEnum_UNRESOLVED;

  static Serializer<StaffPayrollRecoveryInstructionDtoStateEnum>
  get serializer => _$staffPayrollRecoveryInstructionDtoStateEnumSerializer;

  const StaffPayrollRecoveryInstructionDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<StaffPayrollRecoveryInstructionDtoStateEnum> get values =>
      _$staffPayrollRecoveryInstructionDtoStateEnumValues;
  static StaffPayrollRecoveryInstructionDtoStateEnum valueOf(String name) =>
      _$staffPayrollRecoveryInstructionDtoStateEnumValueOf(name);
}
