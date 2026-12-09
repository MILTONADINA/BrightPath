//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_run_approval_response_dto.g.dart';

/// PayrollRunApprovalResponseDto
///
/// Properties:
/// * [approverId]
/// * [runVersion]
/// * [cohortDigest]
/// * [calculationDigest]
/// * [approvedAt]
/// * [status]
@BuiltValue()
abstract class PayrollRunApprovalResponseDto
    implements
        Built<
          PayrollRunApprovalResponseDto,
          PayrollRunApprovalResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'approverId')
  String get approverId;

  @BuiltValueField(wireName: r'runVersion')
  num get runVersion;

  @BuiltValueField(wireName: r'cohortDigest')
  String get cohortDigest;

  @BuiltValueField(wireName: r'calculationDigest')
  String get calculationDigest;

  @BuiltValueField(wireName: r'approvedAt')
  String get approvedAt;

  @BuiltValueField(wireName: r'status')
  PayrollRunApprovalResponseDtoStatusEnum get status;
  // enum statusEnum {  APPROVED,  INVALIDATED,  };

  PayrollRunApprovalResponseDto._();

  factory PayrollRunApprovalResponseDto([
    void updates(PayrollRunApprovalResponseDtoBuilder b),
  ]) = _$PayrollRunApprovalResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollRunApprovalResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollRunApprovalResponseDto> get serializer =>
      _$PayrollRunApprovalResponseDtoSerializer();
}

class _$PayrollRunApprovalResponseDtoSerializer
    implements PrimitiveSerializer<PayrollRunApprovalResponseDto> {
  @override
  final Iterable<Type> types = const [
    PayrollRunApprovalResponseDto,
    _$PayrollRunApprovalResponseDto,
  ];

  @override
  final String wireName = r'PayrollRunApprovalResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollRunApprovalResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'approverId';
    yield serializers.serialize(
      object.approverId,
      specifiedType: const FullType(String),
    );
    yield r'runVersion';
    yield serializers.serialize(
      object.runVersion,
      specifiedType: const FullType(num),
    );
    yield r'cohortDigest';
    yield serializers.serialize(
      object.cohortDigest,
      specifiedType: const FullType(String),
    );
    yield r'calculationDigest';
    yield serializers.serialize(
      object.calculationDigest,
      specifiedType: const FullType(String),
    );
    yield r'approvedAt';
    yield serializers.serialize(
      object.approvedAt,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(PayrollRunApprovalResponseDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollRunApprovalResponseDto object, {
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
    required PayrollRunApprovalResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'approverId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approverId = valueDes;
          break;
        case r'runVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.runVersion = valueDes;
          break;
        case r'cohortDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortDigest = valueDes;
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
        case r'approvedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvedAt = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PayrollRunApprovalResponseDtoStatusEnum,
                    ),
                  )
                  as PayrollRunApprovalResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollRunApprovalResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollRunApprovalResponseDtoBuilder();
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

class PayrollRunApprovalResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const PayrollRunApprovalResponseDtoStatusEnum APPROVED =
      _$payrollRunApprovalResponseDtoStatusEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'INVALIDATED')
  static const PayrollRunApprovalResponseDtoStatusEnum INVALIDATED =
      _$payrollRunApprovalResponseDtoStatusEnum_INVALIDATED;

  static Serializer<PayrollRunApprovalResponseDtoStatusEnum> get serializer =>
      _$payrollRunApprovalResponseDtoStatusEnumSerializer;

  const PayrollRunApprovalResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<PayrollRunApprovalResponseDtoStatusEnum> get values =>
      _$payrollRunApprovalResponseDtoStatusEnumValues;
  static PayrollRunApprovalResponseDtoStatusEnum valueOf(String name) =>
      _$payrollRunApprovalResponseDtoStatusEnumValueOf(name);
}
