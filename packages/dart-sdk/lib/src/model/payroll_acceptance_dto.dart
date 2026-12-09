//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_acceptance_dto.g.dart';

/// PayrollAcceptanceDto
///
/// Properties:
/// * [batchId]
/// * [evidenceRef]
/// * [environment]
/// * [signature] - HMAC-SHA256 over batchId|evidenceRef|environment
/// * [acceptedInstructionIds] - FR-009: instructions this partial acknowledgement accepts; omitted ones stay indeterminate. Signed with the statement. Absent means the whole batch.
@BuiltValue()
abstract class PayrollAcceptanceDto
    implements Built<PayrollAcceptanceDto, PayrollAcceptanceDtoBuilder> {
  @BuiltValueField(wireName: r'batchId')
  String get batchId;

  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'environment')
  PayrollAcceptanceDtoEnvironmentEnum get environment;
  // enum environmentEnum {  SANDBOX,  LIVE,  };

  /// HMAC-SHA256 over batchId|evidenceRef|environment
  @BuiltValueField(wireName: r'signature')
  String get signature;

  /// FR-009: instructions this partial acknowledgement accepts; omitted ones stay indeterminate. Signed with the statement. Absent means the whole batch.
  @BuiltValueField(wireName: r'acceptedInstructionIds')
  BuiltList<String>? get acceptedInstructionIds;

  PayrollAcceptanceDto._();

  factory PayrollAcceptanceDto([void updates(PayrollAcceptanceDtoBuilder b)]) =
      _$PayrollAcceptanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollAcceptanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollAcceptanceDto> get serializer =>
      _$PayrollAcceptanceDtoSerializer();
}

class _$PayrollAcceptanceDtoSerializer
    implements PrimitiveSerializer<PayrollAcceptanceDto> {
  @override
  final Iterable<Type> types = const [
    PayrollAcceptanceDto,
    _$PayrollAcceptanceDto,
  ];

  @override
  final String wireName = r'PayrollAcceptanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollAcceptanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'batchId';
    yield serializers.serialize(
      object.batchId,
      specifiedType: const FullType(String),
    );
    yield r'evidenceRef';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'environment';
    yield serializers.serialize(
      object.environment,
      specifiedType: const FullType(PayrollAcceptanceDtoEnvironmentEnum),
    );
    yield r'signature';
    yield serializers.serialize(
      object.signature,
      specifiedType: const FullType(String),
    );
    if (object.acceptedInstructionIds != null) {
      yield r'acceptedInstructionIds';
      yield serializers.serialize(
        object.acceptedInstructionIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollAcceptanceDto object, {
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
    required PayrollAcceptanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'batchId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.batchId = valueDes;
          break;
        case r'evidenceRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        case r'environment':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PayrollAcceptanceDtoEnvironmentEnum,
                    ),
                  )
                  as PayrollAcceptanceDtoEnvironmentEnum;
          result.environment = valueDes;
          break;
        case r'signature':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signature = valueDes;
          break;
        case r'acceptedInstructionIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.acceptedInstructionIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollAcceptanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollAcceptanceDtoBuilder();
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

class PayrollAcceptanceDtoEnvironmentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SANDBOX')
  static const PayrollAcceptanceDtoEnvironmentEnum SANDBOX =
      _$payrollAcceptanceDtoEnvironmentEnum_SANDBOX;
  @BuiltValueEnumConst(wireName: r'LIVE')
  static const PayrollAcceptanceDtoEnvironmentEnum LIVE =
      _$payrollAcceptanceDtoEnvironmentEnum_LIVE;

  static Serializer<PayrollAcceptanceDtoEnvironmentEnum> get serializer =>
      _$payrollAcceptanceDtoEnvironmentEnumSerializer;

  const PayrollAcceptanceDtoEnvironmentEnum._(String name) : super(name);

  static BuiltSet<PayrollAcceptanceDtoEnvironmentEnum> get values =>
      _$payrollAcceptanceDtoEnvironmentEnumValues;
  static PayrollAcceptanceDtoEnvironmentEnum valueOf(String name) =>
      _$payrollAcceptanceDtoEnvironmentEnumValueOf(name);
}
