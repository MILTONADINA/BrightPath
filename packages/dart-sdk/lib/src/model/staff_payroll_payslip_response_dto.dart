//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_payroll_payslip_line_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_payslip_response_dto.g.dart';

/// StaffPayrollPayslipResponseDto
///
/// Properties:
/// * [kind]
/// * [employeeId]
/// * [runId]
/// * [runVersion]
/// * [currency]
/// * [calculationDigest]
/// * [lines]
/// * [contentDigest]
@BuiltValue()
abstract class StaffPayrollPayslipResponseDto
    implements
        Built<
          StaffPayrollPayslipResponseDto,
          StaffPayrollPayslipResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  StaffPayrollPayslipResponseDtoKindEnum get kind;
  // enum kindEnum {  PAYSLIP,  };

  @BuiltValueField(wireName: r'employeeId')
  String get employeeId;

  @BuiltValueField(wireName: r'runId')
  String get runId;

  @BuiltValueField(wireName: r'runVersion')
  int get runVersion;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'calculationDigest')
  String get calculationDigest;

  @BuiltValueField(wireName: r'lines')
  BuiltList<StaffPayrollPayslipLineDto> get lines;

  @BuiltValueField(wireName: r'contentDigest')
  String get contentDigest;

  StaffPayrollPayslipResponseDto._();

  factory StaffPayrollPayslipResponseDto([
    void updates(StaffPayrollPayslipResponseDtoBuilder b),
  ]) = _$StaffPayrollPayslipResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollPayslipResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollPayslipResponseDto> get serializer =>
      _$StaffPayrollPayslipResponseDtoSerializer();
}

class _$StaffPayrollPayslipResponseDtoSerializer
    implements PrimitiveSerializer<StaffPayrollPayslipResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollPayslipResponseDto,
    _$StaffPayrollPayslipResponseDto,
  ];

  @override
  final String wireName = r'StaffPayrollPayslipResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollPayslipResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(StaffPayrollPayslipResponseDtoKindEnum),
    );
    yield r'employeeId';
    yield serializers.serialize(
      object.employeeId,
      specifiedType: const FullType(String),
    );
    yield r'runId';
    yield serializers.serialize(
      object.runId,
      specifiedType: const FullType(String),
    );
    yield r'runVersion';
    yield serializers.serialize(
      object.runVersion,
      specifiedType: const FullType(int),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'calculationDigest';
    yield serializers.serialize(
      object.calculationDigest,
      specifiedType: const FullType(String),
    );
    yield r'lines';
    yield serializers.serialize(
      object.lines,
      specifiedType: const FullType(BuiltList, [
        FullType(StaffPayrollPayslipLineDto),
      ]),
    );
    yield r'contentDigest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollPayslipResponseDto object, {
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
    required StaffPayrollPayslipResponseDtoBuilder result,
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
                      StaffPayrollPayslipResponseDtoKindEnum,
                    ),
                  )
                  as StaffPayrollPayslipResponseDtoKindEnum;
          result.kind = valueDes;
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
        case r'runId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.runId = valueDes;
          break;
        case r'runVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.runVersion = valueDes;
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
        case r'calculationDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.calculationDigest = valueDes;
          break;
        case r'lines':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StaffPayrollPayslipLineDto),
                    ]),
                  )
                  as BuiltList<StaffPayrollPayslipLineDto>;
          result.lines.replace(valueDes);
          break;
        case r'contentDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollPayslipResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollPayslipResponseDtoBuilder();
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

class StaffPayrollPayslipResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PAYSLIP')
  static const StaffPayrollPayslipResponseDtoKindEnum PAYSLIP =
      _$staffPayrollPayslipResponseDtoKindEnum_PAYSLIP;

  static Serializer<StaffPayrollPayslipResponseDtoKindEnum> get serializer =>
      _$staffPayrollPayslipResponseDtoKindEnumSerializer;

  const StaffPayrollPayslipResponseDtoKindEnum._(String name) : super(name);

  static BuiltSet<StaffPayrollPayslipResponseDtoKindEnum> get values =>
      _$staffPayrollPayslipResponseDtoKindEnumValues;
  static StaffPayrollPayslipResponseDtoKindEnum valueOf(String name) =>
      _$staffPayrollPayslipResponseDtoKindEnumValueOf(name);
}
