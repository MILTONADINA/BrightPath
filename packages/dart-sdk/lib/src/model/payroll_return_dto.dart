//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_return_dto.g.dart';

/// PayrollReturnDto
///
/// Properties:
/// * [returnId] - Replay key: the same return is recorded once (FR-019)
/// * [instructionId] - Instruction the bank returned
/// * [evidenceRef]
/// * [environment]
/// * [signature] - HMAC-SHA256 over return:<returnId>|evidenceRef|environment
@BuiltValue()
abstract class PayrollReturnDto
    implements Built<PayrollReturnDto, PayrollReturnDtoBuilder> {
  /// Replay key: the same return is recorded once (FR-019)
  @BuiltValueField(wireName: r'returnId')
  String get returnId;

  /// Instruction the bank returned
  @BuiltValueField(wireName: r'instructionId')
  String get instructionId;

  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'environment')
  PayrollReturnDtoEnvironmentEnum get environment;
  // enum environmentEnum {  SANDBOX,  LIVE,  };

  /// HMAC-SHA256 over return:<returnId>|evidenceRef|environment
  @BuiltValueField(wireName: r'signature')
  String get signature;

  PayrollReturnDto._();

  factory PayrollReturnDto([void updates(PayrollReturnDtoBuilder b)]) =
      _$PayrollReturnDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollReturnDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollReturnDto> get serializer =>
      _$PayrollReturnDtoSerializer();
}

class _$PayrollReturnDtoSerializer
    implements PrimitiveSerializer<PayrollReturnDto> {
  @override
  final Iterable<Type> types = const [PayrollReturnDto, _$PayrollReturnDto];

  @override
  final String wireName = r'PayrollReturnDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollReturnDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'returnId';
    yield serializers.serialize(
      object.returnId,
      specifiedType: const FullType(String),
    );
    yield r'instructionId';
    yield serializers.serialize(
      object.instructionId,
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
      specifiedType: const FullType(PayrollReturnDtoEnvironmentEnum),
    );
    yield r'signature';
    yield serializers.serialize(
      object.signature,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollReturnDto object, {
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
    required PayrollReturnDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'returnId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.returnId = valueDes;
          break;
        case r'instructionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.instructionId = valueDes;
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
                      PayrollReturnDtoEnvironmentEnum,
                    ),
                  )
                  as PayrollReturnDtoEnvironmentEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollReturnDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollReturnDtoBuilder();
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

class PayrollReturnDtoEnvironmentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SANDBOX')
  static const PayrollReturnDtoEnvironmentEnum SANDBOX =
      _$payrollReturnDtoEnvironmentEnum_SANDBOX;
  @BuiltValueEnumConst(wireName: r'LIVE')
  static const PayrollReturnDtoEnvironmentEnum LIVE =
      _$payrollReturnDtoEnvironmentEnum_LIVE;

  static Serializer<PayrollReturnDtoEnvironmentEnum> get serializer =>
      _$payrollReturnDtoEnvironmentEnumSerializer;

  const PayrollReturnDtoEnvironmentEnum._(String name) : super(name);

  static BuiltSet<PayrollReturnDtoEnvironmentEnum> get values =>
      _$payrollReturnDtoEnvironmentEnumValues;
  static PayrollReturnDtoEnvironmentEnum valueOf(String name) =>
      _$payrollReturnDtoEnvironmentEnumValueOf(name);
}
