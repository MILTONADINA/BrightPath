//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_payroll_calculation_result_dto.dart';
import 'package:brightpath_api/src/model/staff_payroll_non_effects_dto.dart';
import 'package:brightpath_api/src/model/staff_payroll_run_summary_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_calculate_response_dto.g.dart';

/// StaffPayrollCalculateResponseDto
///
/// Properties:
/// * [run]
/// * [result]
/// * [effects]
@BuiltValue()
abstract class StaffPayrollCalculateResponseDto
    implements
        Built<
          StaffPayrollCalculateResponseDto,
          StaffPayrollCalculateResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'run')
  StaffPayrollRunSummaryDto get run;

  @BuiltValueField(wireName: r'result')
  StaffPayrollCalculationResultDto get result;

  @BuiltValueField(wireName: r'effects')
  StaffPayrollNonEffectsDto get effects;

  StaffPayrollCalculateResponseDto._();

  factory StaffPayrollCalculateResponseDto([
    void updates(StaffPayrollCalculateResponseDtoBuilder b),
  ]) = _$StaffPayrollCalculateResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollCalculateResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollCalculateResponseDto> get serializer =>
      _$StaffPayrollCalculateResponseDtoSerializer();
}

class _$StaffPayrollCalculateResponseDtoSerializer
    implements PrimitiveSerializer<StaffPayrollCalculateResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollCalculateResponseDto,
    _$StaffPayrollCalculateResponseDto,
  ];

  @override
  final String wireName = r'StaffPayrollCalculateResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollCalculateResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'run';
    yield serializers.serialize(
      object.run,
      specifiedType: const FullType(StaffPayrollRunSummaryDto),
    );
    yield r'result';
    yield serializers.serialize(
      object.result,
      specifiedType: const FullType(StaffPayrollCalculationResultDto),
    );
    yield r'effects';
    yield serializers.serialize(
      object.effects,
      specifiedType: const FullType(StaffPayrollNonEffectsDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollCalculateResponseDto object, {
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
    required StaffPayrollCalculateResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'run':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(StaffPayrollRunSummaryDto),
                  )
                  as StaffPayrollRunSummaryDto;
          result.run.replace(valueDes);
          break;
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollCalculationResultDto,
                    ),
                  )
                  as StaffPayrollCalculationResultDto;
          result.result.replace(valueDes);
          break;
        case r'effects':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(StaffPayrollNonEffectsDto),
                  )
                  as StaffPayrollNonEffectsDto;
          result.effects.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollCalculateResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollCalculateResponseDtoBuilder();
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
