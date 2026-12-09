//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_payslip_list_item_response_dto.g.dart';

/// PayrollPayslipListItemResponseDto
///
/// Properties:
/// * [payslipId]
/// * [runId]
/// * [runVersion]
/// * [employeeId]
/// * [userId]
/// * [currency]
/// * [calculationDigest]
/// * [contentDigest]
/// * [issuedAt]
@BuiltValue()
abstract class PayrollPayslipListItemResponseDto
    implements
        Built<
          PayrollPayslipListItemResponseDto,
          PayrollPayslipListItemResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'payslipId')
  String get payslipId;

  @BuiltValueField(wireName: r'runId')
  String get runId;

  @BuiltValueField(wireName: r'runVersion')
  num get runVersion;

  @BuiltValueField(wireName: r'employeeId')
  String get employeeId;

  @BuiltValueField(wireName: r'userId')
  String? get userId;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'calculationDigest')
  String get calculationDigest;

  @BuiltValueField(wireName: r'contentDigest')
  String get contentDigest;

  @BuiltValueField(wireName: r'issuedAt')
  String get issuedAt;

  PayrollPayslipListItemResponseDto._();

  factory PayrollPayslipListItemResponseDto([
    void updates(PayrollPayslipListItemResponseDtoBuilder b),
  ]) = _$PayrollPayslipListItemResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollPayslipListItemResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollPayslipListItemResponseDto> get serializer =>
      _$PayrollPayslipListItemResponseDtoSerializer();
}

class _$PayrollPayslipListItemResponseDtoSerializer
    implements PrimitiveSerializer<PayrollPayslipListItemResponseDto> {
  @override
  final Iterable<Type> types = const [
    PayrollPayslipListItemResponseDto,
    _$PayrollPayslipListItemResponseDto,
  ];

  @override
  final String wireName = r'PayrollPayslipListItemResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollPayslipListItemResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'payslipId';
    yield serializers.serialize(
      object.payslipId,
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
      specifiedType: const FullType(num),
    );
    yield r'employeeId';
    yield serializers.serialize(
      object.employeeId,
      specifiedType: const FullType(String),
    );
    yield r'userId';
    yield object.userId == null
        ? null
        : serializers.serialize(
            object.userId,
            specifiedType: const FullType.nullable(String),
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
    yield r'contentDigest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
    yield r'issuedAt';
    yield serializers.serialize(
      object.issuedAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollPayslipListItemResponseDto object, {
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
    required PayrollPayslipListItemResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'payslipId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.payslipId = valueDes;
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
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.runVersion = valueDes;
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
        case r'userId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.userId = valueDes;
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
        case r'contentDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentDigest = valueDes;
          break;
        case r'issuedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollPayslipListItemResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollPayslipListItemResponseDtoBuilder();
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
