//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_recovery_action_dto.g.dart';

/// StaffPayrollRecoveryActionDto
///
/// Properties:
/// * [action]
/// * [employeeId]
/// * [instructionId]
@BuiltValue()
abstract class StaffPayrollRecoveryActionDto
    implements
        Built<
          StaffPayrollRecoveryActionDto,
          StaffPayrollRecoveryActionDtoBuilder
        > {
  @BuiltValueField(wireName: r'action')
  StaffPayrollRecoveryActionDtoActionEnum get action;
  // enum actionEnum {  EMPLOYEE_SAFE_RECOVERY,  };

  @BuiltValueField(wireName: r'employeeId')
  String get employeeId;

  @BuiltValueField(wireName: r'instructionId')
  String get instructionId;

  StaffPayrollRecoveryActionDto._();

  factory StaffPayrollRecoveryActionDto([
    void updates(StaffPayrollRecoveryActionDtoBuilder b),
  ]) = _$StaffPayrollRecoveryActionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollRecoveryActionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollRecoveryActionDto> get serializer =>
      _$StaffPayrollRecoveryActionDtoSerializer();
}

class _$StaffPayrollRecoveryActionDtoSerializer
    implements PrimitiveSerializer<StaffPayrollRecoveryActionDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollRecoveryActionDto,
    _$StaffPayrollRecoveryActionDto,
  ];

  @override
  final String wireName = r'StaffPayrollRecoveryActionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollRecoveryActionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(StaffPayrollRecoveryActionDtoActionEnum),
    );
    yield r'employeeId';
    yield serializers.serialize(
      object.employeeId,
      specifiedType: const FullType(String),
    );
    yield r'instructionId';
    yield serializers.serialize(
      object.instructionId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollRecoveryActionDto object, {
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
    required StaffPayrollRecoveryActionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollRecoveryActionDtoActionEnum,
                    ),
                  )
                  as StaffPayrollRecoveryActionDtoActionEnum;
          result.action = valueDes;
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
        case r'instructionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.instructionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollRecoveryActionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollRecoveryActionDtoBuilder();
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

class StaffPayrollRecoveryActionDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EMPLOYEE_SAFE_RECOVERY')
  static const StaffPayrollRecoveryActionDtoActionEnum EMPLOYEE_SAFE_RECOVERY =
      _$staffPayrollRecoveryActionDtoActionEnum_EMPLOYEE_SAFE_RECOVERY;

  static Serializer<StaffPayrollRecoveryActionDtoActionEnum> get serializer =>
      _$staffPayrollRecoveryActionDtoActionEnumSerializer;

  const StaffPayrollRecoveryActionDtoActionEnum._(String name) : super(name);

  static BuiltSet<StaffPayrollRecoveryActionDtoActionEnum> get values =>
      _$staffPayrollRecoveryActionDtoActionEnumValues;
  static StaffPayrollRecoveryActionDtoActionEnum valueOf(String name) =>
      _$staffPayrollRecoveryActionDtoActionEnumValueOf(name);
}
