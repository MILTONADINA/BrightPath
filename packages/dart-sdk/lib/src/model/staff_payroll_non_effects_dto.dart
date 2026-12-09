//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_non_effects_dto.g.dart';

/// StaffPayrollNonEffectsDto
///
/// Properties:
/// * [approved]
/// * [payslipIssued]
/// * [exportIssued]
/// * [providerInstructed]
/// * [wageSettled]
@BuiltValue()
abstract class StaffPayrollNonEffectsDto
    implements
        Built<StaffPayrollNonEffectsDto, StaffPayrollNonEffectsDtoBuilder> {
  @BuiltValueField(wireName: r'approved')
  bool get approved;

  @BuiltValueField(wireName: r'payslipIssued')
  bool get payslipIssued;

  @BuiltValueField(wireName: r'exportIssued')
  bool get exportIssued;

  @BuiltValueField(wireName: r'providerInstructed')
  bool get providerInstructed;

  @BuiltValueField(wireName: r'wageSettled')
  bool get wageSettled;

  StaffPayrollNonEffectsDto._();

  factory StaffPayrollNonEffectsDto([
    void updates(StaffPayrollNonEffectsDtoBuilder b),
  ]) = _$StaffPayrollNonEffectsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollNonEffectsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollNonEffectsDto> get serializer =>
      _$StaffPayrollNonEffectsDtoSerializer();
}

class _$StaffPayrollNonEffectsDtoSerializer
    implements PrimitiveSerializer<StaffPayrollNonEffectsDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollNonEffectsDto,
    _$StaffPayrollNonEffectsDto,
  ];

  @override
  final String wireName = r'StaffPayrollNonEffectsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollNonEffectsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'approved';
    yield serializers.serialize(
      object.approved,
      specifiedType: const FullType(bool),
    );
    yield r'payslipIssued';
    yield serializers.serialize(
      object.payslipIssued,
      specifiedType: const FullType(bool),
    );
    yield r'exportIssued';
    yield serializers.serialize(
      object.exportIssued,
      specifiedType: const FullType(bool),
    );
    yield r'providerInstructed';
    yield serializers.serialize(
      object.providerInstructed,
      specifiedType: const FullType(bool),
    );
    yield r'wageSettled';
    yield serializers.serialize(
      object.wageSettled,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollNonEffectsDto object, {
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
    required StaffPayrollNonEffectsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'approved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.approved = valueDes;
          break;
        case r'payslipIssued':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.payslipIssued = valueDes;
          break;
        case r'exportIssued':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.exportIssued = valueDes;
          break;
        case r'providerInstructed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.providerInstructed = valueDes;
          break;
        case r'wageSettled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.wageSettled = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollNonEffectsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollNonEffectsDtoBuilder();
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
