//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_time_input_response_dto.g.dart';

/// PayrollTimeInputResponseDto
///
/// Properties:
/// * [id]
/// * [sourceKind]
/// * [sourceId]
/// * [unit]
/// * [quantity] - Exact two-place decimal of the approved quantity
/// * [adjustsId]
/// * [replayed]
@BuiltValue()
abstract class PayrollTimeInputResponseDto
    implements
        Built<PayrollTimeInputResponseDto, PayrollTimeInputResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'source_kind')
  PayrollTimeInputResponseDtoSourceKindEnum get sourceKind;
  // enum sourceKindEnum {  TIMESHEET,  LEAVE,  };

  @BuiltValueField(wireName: r'source_id')
  String? get sourceId;

  @BuiltValueField(wireName: r'unit')
  PayrollTimeInputResponseDtoUnitEnum? get unit;
  // enum unitEnum {  MINUTES,  DAYS,  };

  /// Exact two-place decimal of the approved quantity
  @BuiltValueField(wireName: r'quantity')
  String? get quantity;

  @BuiltValueField(wireName: r'adjusts_id')
  JsonObject? get adjustsId;

  @BuiltValueField(wireName: r'replayed')
  bool? get replayed;

  PayrollTimeInputResponseDto._();

  factory PayrollTimeInputResponseDto([
    void updates(PayrollTimeInputResponseDtoBuilder b),
  ]) = _$PayrollTimeInputResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollTimeInputResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollTimeInputResponseDto> get serializer =>
      _$PayrollTimeInputResponseDtoSerializer();
}

class _$PayrollTimeInputResponseDtoSerializer
    implements PrimitiveSerializer<PayrollTimeInputResponseDto> {
  @override
  final Iterable<Type> types = const [
    PayrollTimeInputResponseDto,
    _$PayrollTimeInputResponseDto,
  ];

  @override
  final String wireName = r'PayrollTimeInputResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollTimeInputResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'source_kind';
    yield serializers.serialize(
      object.sourceKind,
      specifiedType: const FullType(PayrollTimeInputResponseDtoSourceKindEnum),
    );
    if (object.sourceId != null) {
      yield r'source_id';
      yield serializers.serialize(
        object.sourceId,
        specifiedType: const FullType(String),
      );
    }
    if (object.unit != null) {
      yield r'unit';
      yield serializers.serialize(
        object.unit,
        specifiedType: const FullType(PayrollTimeInputResponseDtoUnitEnum),
      );
    }
    if (object.quantity != null) {
      yield r'quantity';
      yield serializers.serialize(
        object.quantity,
        specifiedType: const FullType(String),
      );
    }
    if (object.adjustsId != null) {
      yield r'adjusts_id';
      yield serializers.serialize(
        object.adjustsId,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.replayed != null) {
      yield r'replayed';
      yield serializers.serialize(
        object.replayed,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollTimeInputResponseDto object, {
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
    required PayrollTimeInputResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'source_kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
              PayrollTimeInputResponseDtoSourceKindEnum,
            ),
          ) as PayrollTimeInputResponseDtoSourceKindEnum;
          result.sourceKind = valueDes;
          break;
        case r'source_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceId = valueDes;
          break;
        case r'unit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(PayrollTimeInputResponseDtoUnitEnum),
          ) as PayrollTimeInputResponseDtoUnitEnum;
          result.unit = valueDes;
          break;
        case r'quantity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.quantity = valueDes;
          break;
        case r'adjusts_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.adjustsId = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollTimeInputResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollTimeInputResponseDtoBuilder();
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

class PayrollTimeInputResponseDtoSourceKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'TIMESHEET')
  static const PayrollTimeInputResponseDtoSourceKindEnum TIMESHEET =
      _$payrollTimeInputResponseDtoSourceKindEnum_TIMESHEET;
  @BuiltValueEnumConst(wireName: r'LEAVE')
  static const PayrollTimeInputResponseDtoSourceKindEnum LEAVE =
      _$payrollTimeInputResponseDtoSourceKindEnum_LEAVE;

  static Serializer<PayrollTimeInputResponseDtoSourceKindEnum> get serializer =>
      _$payrollTimeInputResponseDtoSourceKindEnumSerializer;

  const PayrollTimeInputResponseDtoSourceKindEnum._(String name) : super(name);

  static BuiltSet<PayrollTimeInputResponseDtoSourceKindEnum> get values =>
      _$payrollTimeInputResponseDtoSourceKindEnumValues;
  static PayrollTimeInputResponseDtoSourceKindEnum valueOf(String name) =>
      _$payrollTimeInputResponseDtoSourceKindEnumValueOf(name);
}

class PayrollTimeInputResponseDtoUnitEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MINUTES')
  static const PayrollTimeInputResponseDtoUnitEnum MINUTES =
      _$payrollTimeInputResponseDtoUnitEnum_MINUTES;
  @BuiltValueEnumConst(wireName: r'DAYS')
  static const PayrollTimeInputResponseDtoUnitEnum DAYS =
      _$payrollTimeInputResponseDtoUnitEnum_DAYS;

  static Serializer<PayrollTimeInputResponseDtoUnitEnum> get serializer =>
      _$payrollTimeInputResponseDtoUnitEnumSerializer;

  const PayrollTimeInputResponseDtoUnitEnum._(String name) : super(name);

  static BuiltSet<PayrollTimeInputResponseDtoUnitEnum> get values =>
      _$payrollTimeInputResponseDtoUnitEnumValues;
  static PayrollTimeInputResponseDtoUnitEnum valueOf(String name) =>
      _$payrollTimeInputResponseDtoUnitEnumValueOf(name);
}
