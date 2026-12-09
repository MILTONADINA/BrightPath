//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_line_dto.g.dart';

/// StaffPayrollLineDto
///
/// Properties:
/// * [employeeId]
/// * [kind]
/// * [amount] - Exact decimal string
/// * [currency]
/// * [ruleId]
/// * [sourceRef]
@BuiltValue()
abstract class StaffPayrollLineDto
    implements Built<StaffPayrollLineDto, StaffPayrollLineDtoBuilder> {
  @BuiltValueField(wireName: r'employeeId')
  String get employeeId;

  @BuiltValueField(wireName: r'kind')
  StaffPayrollLineDtoKindEnum get kind;
  // enum kindEnum {  EARNING,  DEDUCTION,  TAX,  EMPLOYER_CONTRIBUTION,  NET,  };

  /// Exact decimal string
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'ruleId')
  String? get ruleId;

  @BuiltValueField(wireName: r'sourceRef')
  String get sourceRef;

  StaffPayrollLineDto._();

  factory StaffPayrollLineDto([void updates(StaffPayrollLineDtoBuilder b)]) =
      _$StaffPayrollLineDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollLineDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollLineDto> get serializer =>
      _$StaffPayrollLineDtoSerializer();
}

class _$StaffPayrollLineDtoSerializer
    implements PrimitiveSerializer<StaffPayrollLineDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollLineDto,
    _$StaffPayrollLineDto,
  ];

  @override
  final String wireName = r'StaffPayrollLineDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollLineDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'employeeId';
    yield serializers.serialize(
      object.employeeId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(StaffPayrollLineDtoKindEnum),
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
    StaffPayrollLineDto object, {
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
    required StaffPayrollLineDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(StaffPayrollLineDtoKindEnum),
                  )
                  as StaffPayrollLineDtoKindEnum;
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
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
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
  StaffPayrollLineDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollLineDtoBuilder();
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

class StaffPayrollLineDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EARNING')
  static const StaffPayrollLineDtoKindEnum EARNING =
      _$staffPayrollLineDtoKindEnum_EARNING;
  @BuiltValueEnumConst(wireName: r'DEDUCTION')
  static const StaffPayrollLineDtoKindEnum DEDUCTION =
      _$staffPayrollLineDtoKindEnum_DEDUCTION;
  @BuiltValueEnumConst(wireName: r'TAX')
  static const StaffPayrollLineDtoKindEnum TAX =
      _$staffPayrollLineDtoKindEnum_TAX;
  @BuiltValueEnumConst(wireName: r'EMPLOYER_CONTRIBUTION')
  static const StaffPayrollLineDtoKindEnum EMPLOYER_CONTRIBUTION =
      _$staffPayrollLineDtoKindEnum_EMPLOYER_CONTRIBUTION;
  @BuiltValueEnumConst(wireName: r'NET')
  static const StaffPayrollLineDtoKindEnum NET =
      _$staffPayrollLineDtoKindEnum_NET;

  static Serializer<StaffPayrollLineDtoKindEnum> get serializer =>
      _$staffPayrollLineDtoKindEnumSerializer;

  const StaffPayrollLineDtoKindEnum._(String name) : super(name);

  static BuiltSet<StaffPayrollLineDtoKindEnum> get values =>
      _$staffPayrollLineDtoKindEnumValues;
  static StaffPayrollLineDtoKindEnum valueOf(String name) =>
      _$staffPayrollLineDtoKindEnumValueOf(name);
}
