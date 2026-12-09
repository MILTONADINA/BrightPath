//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_instruction_state_dto.g.dart';

/// StaffPayrollInstructionStateDto
///
/// Properties:
/// * [employeeId]
/// * [state]
/// * [amount] - Exact decimal string
/// * [currency]
@BuiltValue()
abstract class StaffPayrollInstructionStateDto
    implements
        Built<
          StaffPayrollInstructionStateDto,
          StaffPayrollInstructionStateDtoBuilder
        > {
  @BuiltValueField(wireName: r'employeeId')
  String get employeeId;

  @BuiltValueField(wireName: r'state')
  StaffPayrollInstructionStateDtoStateEnum get state;
  // enum stateEnum {  INSTRUCTED,  INDETERMINATE,  ACCEPTED,  SETTLED,  RETURNED,  UNRESOLVED,  };

  /// Exact decimal string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  StaffPayrollInstructionStateDto._();

  factory StaffPayrollInstructionStateDto([
    void updates(StaffPayrollInstructionStateDtoBuilder b),
  ]) = _$StaffPayrollInstructionStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollInstructionStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollInstructionStateDto> get serializer =>
      _$StaffPayrollInstructionStateDtoSerializer();
}

class _$StaffPayrollInstructionStateDtoSerializer
    implements PrimitiveSerializer<StaffPayrollInstructionStateDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollInstructionStateDto,
    _$StaffPayrollInstructionStateDto,
  ];

  @override
  final String wireName = r'StaffPayrollInstructionStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollInstructionStateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'employeeId';
    yield serializers.serialize(
      object.employeeId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(StaffPayrollInstructionStateDtoStateEnum),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollInstructionStateDto object, {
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
    required StaffPayrollInstructionStateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'employeeId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employeeId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollInstructionStateDtoStateEnum,
                    ),
                  )
                  as StaffPayrollInstructionStateDtoStateEnum;
          result.state = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollInstructionStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollInstructionStateDtoBuilder();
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

class StaffPayrollInstructionStateDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'INSTRUCTED')
  static const StaffPayrollInstructionStateDtoStateEnum INSTRUCTED =
      _$staffPayrollInstructionStateDtoStateEnum_INSTRUCTED;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const StaffPayrollInstructionStateDtoStateEnum INDETERMINATE =
      _$staffPayrollInstructionStateDtoStateEnum_INDETERMINATE;
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const StaffPayrollInstructionStateDtoStateEnum ACCEPTED =
      _$staffPayrollInstructionStateDtoStateEnum_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'SETTLED')
  static const StaffPayrollInstructionStateDtoStateEnum SETTLED =
      _$staffPayrollInstructionStateDtoStateEnum_SETTLED;
  @BuiltValueEnumConst(wireName: r'RETURNED')
  static const StaffPayrollInstructionStateDtoStateEnum RETURNED =
      _$staffPayrollInstructionStateDtoStateEnum_RETURNED;
  @BuiltValueEnumConst(wireName: r'UNRESOLVED')
  static const StaffPayrollInstructionStateDtoStateEnum UNRESOLVED =
      _$staffPayrollInstructionStateDtoStateEnum_UNRESOLVED;

  static Serializer<StaffPayrollInstructionStateDtoStateEnum> get serializer =>
      _$staffPayrollInstructionStateDtoStateEnumSerializer;

  const StaffPayrollInstructionStateDtoStateEnum._(String name) : super(name);

  static BuiltSet<StaffPayrollInstructionStateDtoStateEnum> get values =>
      _$staffPayrollInstructionStateDtoStateEnumValues;
  static StaffPayrollInstructionStateDtoStateEnum valueOf(String name) =>
      _$staffPayrollInstructionStateDtoStateEnumValueOf(name);
}
