//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_correction_dto.g.dart';

/// PayrollCorrectionDto
///
/// Properties:
/// * [intentId] - Replay key (intent_id): a retried correction returns the version it already created
/// * [kind]
/// * [deltaNet] - Exact signed decimal change to the approved net, at the run currency minor units
@BuiltValue()
abstract class PayrollCorrectionDto
    implements Built<PayrollCorrectionDto, PayrollCorrectionDtoBuilder> {
  /// Replay key (intent_id): a retried correction returns the version it already created
  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  PayrollCorrectionDtoKindEnum get kind;
  // enum kindEnum {  LATE_RETURN,  RETROACTIVE_RULE,  OFF_CYCLE,  };

  /// Exact signed decimal change to the approved net, at the run currency minor units
  @BuiltValueField(wireName: r'deltaNet')
  String get deltaNet;

  PayrollCorrectionDto._();

  factory PayrollCorrectionDto([void updates(PayrollCorrectionDtoBuilder b)]) =
      _$PayrollCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollCorrectionDto> get serializer =>
      _$PayrollCorrectionDtoSerializer();
}

class _$PayrollCorrectionDtoSerializer
    implements PrimitiveSerializer<PayrollCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    PayrollCorrectionDto,
    _$PayrollCorrectionDto,
  ];

  @override
  final String wireName = r'PayrollCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(PayrollCorrectionDtoKindEnum),
    );
    yield r'deltaNet';
    yield serializers.serialize(
      object.deltaNet,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollCorrectionDto object, {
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
    required PayrollCorrectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(PayrollCorrectionDtoKindEnum),
                  )
                  as PayrollCorrectionDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'deltaNet':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deltaNet = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollCorrectionDtoBuilder();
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

class PayrollCorrectionDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LATE_RETURN')
  static const PayrollCorrectionDtoKindEnum LATE_RETURN =
      _$payrollCorrectionDtoKindEnum_LATE_RETURN;
  @BuiltValueEnumConst(wireName: r'RETROACTIVE_RULE')
  static const PayrollCorrectionDtoKindEnum RETROACTIVE_RULE =
      _$payrollCorrectionDtoKindEnum_RETROACTIVE_RULE;
  @BuiltValueEnumConst(wireName: r'OFF_CYCLE')
  static const PayrollCorrectionDtoKindEnum OFF_CYCLE =
      _$payrollCorrectionDtoKindEnum_OFF_CYCLE;

  static Serializer<PayrollCorrectionDtoKindEnum> get serializer =>
      _$payrollCorrectionDtoKindEnumSerializer;

  const PayrollCorrectionDtoKindEnum._(String name) : super(name);

  static BuiltSet<PayrollCorrectionDtoKindEnum> get values =>
      _$payrollCorrectionDtoKindEnumValues;
  static PayrollCorrectionDtoKindEnum valueOf(String name) =>
      _$payrollCorrectionDtoKindEnumValueOf(name);
}
