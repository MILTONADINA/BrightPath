//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_payslip_line_dto.g.dart';

/// StaffPayrollPayslipLineDto
///
/// Properties:
/// * [kind]
/// * [amount] - Exact decimal string
/// * [ruleId]
/// * [sourceRef]
@BuiltValue()
abstract class StaffPayrollPayslipLineDto
    implements
        Built<StaffPayrollPayslipLineDto, StaffPayrollPayslipLineDtoBuilder> {
  @BuiltValueField(wireName: r'kind')
  StaffPayrollPayslipLineDtoKindEnum get kind;
  // enum kindEnum {  EARNING,  DEDUCTION,  TAX,  EMPLOYER_CONTRIBUTION,  NET,  };

  /// Exact decimal string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'ruleId')
  String? get ruleId;

  @BuiltValueField(wireName: r'sourceRef')
  String get sourceRef;

  StaffPayrollPayslipLineDto._();

  factory StaffPayrollPayslipLineDto([
    void updates(StaffPayrollPayslipLineDtoBuilder b),
  ]) = _$StaffPayrollPayslipLineDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollPayslipLineDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollPayslipLineDto> get serializer =>
      _$StaffPayrollPayslipLineDtoSerializer();
}

class _$StaffPayrollPayslipLineDtoSerializer
    implements PrimitiveSerializer<StaffPayrollPayslipLineDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollPayslipLineDto,
    _$StaffPayrollPayslipLineDto,
  ];

  @override
  final String wireName = r'StaffPayrollPayslipLineDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollPayslipLineDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(StaffPayrollPayslipLineDtoKindEnum),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'ruleId';
    yield object.ruleId == null
        ? null
        : serializers.serialize(
            object.ruleId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'sourceRef';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollPayslipLineDto object, {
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
    required StaffPayrollPayslipLineDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollPayslipLineDtoKindEnum,
                    ),
                  )
                  as StaffPayrollPayslipLineDtoKindEnum;
          result.kind = valueDes;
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
        case r'ruleId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.ruleId = valueDes;
          break;
        case r'sourceRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollPayslipLineDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollPayslipLineDtoBuilder();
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

class StaffPayrollPayslipLineDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EARNING')
  static const StaffPayrollPayslipLineDtoKindEnum EARNING =
      _$staffPayrollPayslipLineDtoKindEnum_EARNING;
  @BuiltValueEnumConst(wireName: r'DEDUCTION')
  static const StaffPayrollPayslipLineDtoKindEnum DEDUCTION =
      _$staffPayrollPayslipLineDtoKindEnum_DEDUCTION;
  @BuiltValueEnumConst(wireName: r'TAX')
  static const StaffPayrollPayslipLineDtoKindEnum TAX =
      _$staffPayrollPayslipLineDtoKindEnum_TAX;
  @BuiltValueEnumConst(wireName: r'EMPLOYER_CONTRIBUTION')
  static const StaffPayrollPayslipLineDtoKindEnum EMPLOYER_CONTRIBUTION =
      _$staffPayrollPayslipLineDtoKindEnum_EMPLOYER_CONTRIBUTION;
  @BuiltValueEnumConst(wireName: r'NET')
  static const StaffPayrollPayslipLineDtoKindEnum NET =
      _$staffPayrollPayslipLineDtoKindEnum_NET;

  static Serializer<StaffPayrollPayslipLineDtoKindEnum> get serializer =>
      _$staffPayrollPayslipLineDtoKindEnumSerializer;

  const StaffPayrollPayslipLineDtoKindEnum._(String name) : super(name);

  static BuiltSet<StaffPayrollPayslipLineDtoKindEnum> get values =>
      _$staffPayrollPayslipLineDtoKindEnumValues;
  static StaffPayrollPayslipLineDtoKindEnum valueOf(String name) =>
      _$staffPayrollPayslipLineDtoKindEnumValueOf(name);
}
