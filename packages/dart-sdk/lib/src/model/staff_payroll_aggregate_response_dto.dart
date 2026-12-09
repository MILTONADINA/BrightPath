//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_aggregate_response_dto.g.dart';

/// StaffPayrollAggregateResponseDto
///
/// Properties:
/// * [status]
/// * [employeeCount] - Present when status is OK
/// * [totals] - Exact net total per currency; present when status is OK
/// * [reason] - Present when status is SUPPRESSED
@BuiltValue()
abstract class StaffPayrollAggregateResponseDto
    implements
        Built<
          StaffPayrollAggregateResponseDto,
          StaffPayrollAggregateResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'status')
  StaffPayrollAggregateResponseDtoStatusEnum get status;
  // enum statusEnum {  OK,  SUPPRESSED,  };

  /// Present when status is OK
  @BuiltValueField(wireName: r'employeeCount')
  int? get employeeCount;

  /// Exact net total per currency; present when status is OK
  @BuiltValueField(wireName: r'totals')
  BuiltMap<String, String>? get totals;

  /// Present when status is SUPPRESSED
  @BuiltValueField(wireName: r'reason')
  StaffPayrollAggregateResponseDtoReasonEnum? get reason;
  // enum reasonEnum {  SMALL_COHORT,  };

  StaffPayrollAggregateResponseDto._();

  factory StaffPayrollAggregateResponseDto([
    void updates(StaffPayrollAggregateResponseDtoBuilder b),
  ]) = _$StaffPayrollAggregateResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollAggregateResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollAggregateResponseDto> get serializer =>
      _$StaffPayrollAggregateResponseDtoSerializer();
}

class _$StaffPayrollAggregateResponseDtoSerializer
    implements PrimitiveSerializer<StaffPayrollAggregateResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollAggregateResponseDto,
    _$StaffPayrollAggregateResponseDto,
  ];

  @override
  final String wireName = r'StaffPayrollAggregateResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollAggregateResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(StaffPayrollAggregateResponseDtoStatusEnum),
    );
    if (object.employeeCount != null) {
      yield r'employeeCount';
      yield serializers.serialize(
        object.employeeCount,
        specifiedType: const FullType(int),
      );
    }
    if (object.totals != null) {
      yield r'totals';
      yield serializers.serialize(
        object.totals,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType(String),
        ]),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(
          StaffPayrollAggregateResponseDtoReasonEnum,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollAggregateResponseDto object, {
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
    required StaffPayrollAggregateResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollAggregateResponseDtoStatusEnum,
                    ),
                  )
                  as StaffPayrollAggregateResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'employeeCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.employeeCount = valueDes;
          break;
        case r'totals':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(String),
                    ]),
                  )
                  as BuiltMap<String, String>;
          result.totals.replace(valueDes);
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollAggregateResponseDtoReasonEnum,
                    ),
                  )
                  as StaffPayrollAggregateResponseDtoReasonEnum;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollAggregateResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollAggregateResponseDtoBuilder();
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

class StaffPayrollAggregateResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OK')
  static const StaffPayrollAggregateResponseDtoStatusEnum OK =
      _$staffPayrollAggregateResponseDtoStatusEnum_OK;
  @BuiltValueEnumConst(wireName: r'SUPPRESSED')
  static const StaffPayrollAggregateResponseDtoStatusEnum SUPPRESSED =
      _$staffPayrollAggregateResponseDtoStatusEnum_SUPPRESSED;

  static Serializer<StaffPayrollAggregateResponseDtoStatusEnum>
  get serializer => _$staffPayrollAggregateResponseDtoStatusEnumSerializer;

  const StaffPayrollAggregateResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<StaffPayrollAggregateResponseDtoStatusEnum> get values =>
      _$staffPayrollAggregateResponseDtoStatusEnumValues;
  static StaffPayrollAggregateResponseDtoStatusEnum valueOf(String name) =>
      _$staffPayrollAggregateResponseDtoStatusEnumValueOf(name);
}

class StaffPayrollAggregateResponseDtoReasonEnum extends EnumClass {
  /// Present when status is SUPPRESSED
  @BuiltValueEnumConst(wireName: r'SMALL_COHORT')
  static const StaffPayrollAggregateResponseDtoReasonEnum SMALL_COHORT =
      _$staffPayrollAggregateResponseDtoReasonEnum_SMALL_COHORT;

  static Serializer<StaffPayrollAggregateResponseDtoReasonEnum>
  get serializer => _$staffPayrollAggregateResponseDtoReasonEnumSerializer;

  const StaffPayrollAggregateResponseDtoReasonEnum._(String name) : super(name);

  static BuiltSet<StaffPayrollAggregateResponseDtoReasonEnum> get values =>
      _$staffPayrollAggregateResponseDtoReasonEnumValues;
  static StaffPayrollAggregateResponseDtoReasonEnum valueOf(String name) =>
      _$staffPayrollAggregateResponseDtoReasonEnumValueOf(name);
}
