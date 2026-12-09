//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_payroll_recovery_instruction_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_recovery_response_dto.g.dart';

/// StaffPayrollRecoveryResponseDto
///
/// Properties:
/// * [runId]
/// * [instructions]
@BuiltValue()
abstract class StaffPayrollRecoveryResponseDto
    implements
        Built<
          StaffPayrollRecoveryResponseDto,
          StaffPayrollRecoveryResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'runId')
  String get runId;

  @BuiltValueField(wireName: r'instructions')
  BuiltList<StaffPayrollRecoveryInstructionDto> get instructions;

  StaffPayrollRecoveryResponseDto._();

  factory StaffPayrollRecoveryResponseDto([
    void updates(StaffPayrollRecoveryResponseDtoBuilder b),
  ]) = _$StaffPayrollRecoveryResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollRecoveryResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollRecoveryResponseDto> get serializer =>
      _$StaffPayrollRecoveryResponseDtoSerializer();
}

class _$StaffPayrollRecoveryResponseDtoSerializer
    implements PrimitiveSerializer<StaffPayrollRecoveryResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollRecoveryResponseDto,
    _$StaffPayrollRecoveryResponseDto,
  ];

  @override
  final String wireName = r'StaffPayrollRecoveryResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollRecoveryResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'runId';
    yield serializers.serialize(
      object.runId,
      specifiedType: const FullType(String),
    );
    yield r'instructions';
    yield serializers.serialize(
      object.instructions,
      specifiedType: const FullType(BuiltList, [
        FullType(StaffPayrollRecoveryInstructionDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollRecoveryResponseDto object, {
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
    required StaffPayrollRecoveryResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'runId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.runId = valueDes;
          break;
        case r'instructions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StaffPayrollRecoveryInstructionDto),
                    ]),
                  )
                  as BuiltList<StaffPayrollRecoveryInstructionDto>;
          result.instructions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollRecoveryResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollRecoveryResponseDtoBuilder();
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
