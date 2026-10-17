//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_time_input_dto.g.dart';

/// PayrollTimeInputDto
///
/// Properties:
/// * [cohortId] - Frozen payroll cohort (owned by BPA-PAYROLL)
/// * [staffId]
/// * [sourceKind]
/// * [sourceId] - Approved timesheet version id, or leave decision id
/// * [policyRef] - Exact calculation policy reference
/// * [adjustsId] - Earlier input this one adjusts
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class PayrollTimeInputDto
    implements Built<PayrollTimeInputDto, PayrollTimeInputDtoBuilder> {
  /// Frozen payroll cohort (owned by BPA-PAYROLL)
  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'source_kind')
  PayrollTimeInputDtoSourceKindEnum get sourceKind;
  // enum sourceKindEnum {  TIMESHEET,  LEAVE,  };

  /// Approved timesheet version id, or leave decision id
  @BuiltValueField(wireName: r'source_id')
  String get sourceId;

  /// Exact calculation policy reference
  @BuiltValueField(wireName: r'policy_ref')
  String get policyRef;

  /// Earlier input this one adjusts
  @BuiltValueField(wireName: r'adjusts_id')
  String? get adjustsId;

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PayrollTimeInputDto._();

  factory PayrollTimeInputDto([void updates(PayrollTimeInputDtoBuilder b)]) =
      _$PayrollTimeInputDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollTimeInputDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollTimeInputDto> get serializer =>
      _$PayrollTimeInputDtoSerializer();
}

class _$PayrollTimeInputDtoSerializer
    implements PrimitiveSerializer<PayrollTimeInputDto> {
  @override
  final Iterable<Type> types = const [
    PayrollTimeInputDto,
    _$PayrollTimeInputDto,
  ];

  @override
  final String wireName = r'PayrollTimeInputDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollTimeInputDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'source_kind';
    yield serializers.serialize(
      object.sourceKind,
      specifiedType: const FullType(PayrollTimeInputDtoSourceKindEnum),
    );
    yield r'source_id';
    yield serializers.serialize(
      object.sourceId,
      specifiedType: const FullType(String),
    );
    yield r'policy_ref';
    yield serializers.serialize(
      object.policyRef,
      specifiedType: const FullType(String),
    );
    if (object.adjustsId != null) {
      yield r'adjusts_id';
      yield serializers.serialize(
        object.adjustsId,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollTimeInputDto object, {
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
    required PayrollTimeInputDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'cohort_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.cohortId = valueDes;
          break;
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'source_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PayrollTimeInputDtoSourceKindEnum),
          ) as PayrollTimeInputDtoSourceKindEnum;
          result.sourceKind = valueDes;
          break;
        case r'source_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceId = valueDes;
          break;
        case r'policy_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyRef = valueDes;
          break;
        case r'adjusts_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.adjustsId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollTimeInputDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollTimeInputDtoBuilder();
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

class PayrollTimeInputDtoSourceKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'TIMESHEET')
  static const PayrollTimeInputDtoSourceKindEnum TIMESHEET =
      _$payrollTimeInputDtoSourceKindEnum_TIMESHEET;
  @BuiltValueEnumConst(wireName: r'LEAVE')
  static const PayrollTimeInputDtoSourceKindEnum LEAVE =
      _$payrollTimeInputDtoSourceKindEnum_LEAVE;

  static Serializer<PayrollTimeInputDtoSourceKindEnum> get serializer =>
      _$payrollTimeInputDtoSourceKindEnumSerializer;

  const PayrollTimeInputDtoSourceKindEnum._(String name) : super(name);

  static BuiltSet<PayrollTimeInputDtoSourceKindEnum> get values =>
      _$payrollTimeInputDtoSourceKindEnumValues;
  static PayrollTimeInputDtoSourceKindEnum valueOf(String name) =>
      _$payrollTimeInputDtoSourceKindEnumValueOf(name);
}
