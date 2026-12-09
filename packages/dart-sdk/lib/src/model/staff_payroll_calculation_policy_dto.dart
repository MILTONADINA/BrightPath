//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_calculation_policy_dto.g.dart';

/// StaffPayrollCalculationPolicyDto
///
/// Properties:
/// * [minorUnits]
/// * [roundingMode]
/// * [effectiveFrom]
/// * [effectiveTo]
@BuiltValue()
abstract class StaffPayrollCalculationPolicyDto
    implements
        Built<
          StaffPayrollCalculationPolicyDto,
          StaffPayrollCalculationPolicyDtoBuilder
        > {
  @BuiltValueField(wireName: r'minorUnits')
  int get minorUnits;

  @BuiltValueField(wireName: r'roundingMode')
  StaffPayrollCalculationPolicyDtoRoundingModeEnum get roundingMode;
  // enum roundingModeEnum {  HALF_UP,  HALF_EVEN,  };

  @BuiltValueField(wireName: r'effectiveFrom')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'effectiveTo')
  String? get effectiveTo;

  StaffPayrollCalculationPolicyDto._();

  factory StaffPayrollCalculationPolicyDto([
    void updates(StaffPayrollCalculationPolicyDtoBuilder b),
  ]) = _$StaffPayrollCalculationPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollCalculationPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollCalculationPolicyDto> get serializer =>
      _$StaffPayrollCalculationPolicyDtoSerializer();
}

class _$StaffPayrollCalculationPolicyDtoSerializer
    implements PrimitiveSerializer<StaffPayrollCalculationPolicyDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollCalculationPolicyDto,
    _$StaffPayrollCalculationPolicyDto,
  ];

  @override
  final String wireName = r'StaffPayrollCalculationPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollCalculationPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'minorUnits';
    yield serializers.serialize(
      object.minorUnits,
      specifiedType: const FullType(int),
    );
    yield r'roundingMode';
    yield serializers.serialize(
      object.roundingMode,
      specifiedType: const FullType(
        StaffPayrollCalculationPolicyDtoRoundingModeEnum,
      ),
    );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'effectiveTo';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollCalculationPolicyDto object, {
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
    required StaffPayrollCalculationPolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'minorUnits':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.minorUnits = valueDes;
          break;
        case r'roundingMode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollCalculationPolicyDtoRoundingModeEnum,
                    ),
                  )
                  as StaffPayrollCalculationPolicyDtoRoundingModeEnum;
          result.roundingMode = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'effectiveTo':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollCalculationPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollCalculationPolicyDtoBuilder();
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

class StaffPayrollCalculationPolicyDtoRoundingModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'HALF_UP')
  static const StaffPayrollCalculationPolicyDtoRoundingModeEnum HALF_UP =
      _$staffPayrollCalculationPolicyDtoRoundingModeEnum_HALF_UP;
  @BuiltValueEnumConst(wireName: r'HALF_EVEN')
  static const StaffPayrollCalculationPolicyDtoRoundingModeEnum HALF_EVEN =
      _$staffPayrollCalculationPolicyDtoRoundingModeEnum_HALF_EVEN;

  static Serializer<StaffPayrollCalculationPolicyDtoRoundingModeEnum>
  get serializer =>
      _$staffPayrollCalculationPolicyDtoRoundingModeEnumSerializer;

  const StaffPayrollCalculationPolicyDtoRoundingModeEnum._(String name)
    : super(name);

  static BuiltSet<StaffPayrollCalculationPolicyDtoRoundingModeEnum>
  get values => _$staffPayrollCalculationPolicyDtoRoundingModeEnumValues;
  static StaffPayrollCalculationPolicyDtoRoundingModeEnum valueOf(
    String name,
  ) => _$staffPayrollCalculationPolicyDtoRoundingModeEnumValueOf(name);
}
