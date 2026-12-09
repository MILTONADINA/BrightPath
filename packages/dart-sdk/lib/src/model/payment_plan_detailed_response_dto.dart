//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/payment_plan_installment_response_dto.dart';
import 'package:brightpath_api/src/model/payment_plan_student_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payment_plan_detailed_response_dto.g.dart';

/// PaymentPlanDetailedResponseDto
///
/// Properties:
/// * [id]
/// * [totalAmount]
/// * [currency]
/// * [status]
/// * [student]
/// * [installments]
@BuiltValue()
abstract class PaymentPlanDetailedResponseDto
    implements
        Built<
          PaymentPlanDetailedResponseDto,
          PaymentPlanDetailedResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'total_amount')
  String get totalAmount;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'status')
  PaymentPlanDetailedResponseDtoStatusEnum get status;
  // enum statusEnum {  active,  completed,  cancelled,  };

  @BuiltValueField(wireName: r'student')
  PaymentPlanStudentResponseDto get student;

  @BuiltValueField(wireName: r'installments')
  BuiltList<PaymentPlanInstallmentResponseDto> get installments;

  PaymentPlanDetailedResponseDto._();

  factory PaymentPlanDetailedResponseDto([
    void updates(PaymentPlanDetailedResponseDtoBuilder b),
  ]) = _$PaymentPlanDetailedResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PaymentPlanDetailedResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PaymentPlanDetailedResponseDto> get serializer =>
      _$PaymentPlanDetailedResponseDtoSerializer();
}

class _$PaymentPlanDetailedResponseDtoSerializer
    implements PrimitiveSerializer<PaymentPlanDetailedResponseDto> {
  @override
  final Iterable<Type> types = const [
    PaymentPlanDetailedResponseDto,
    _$PaymentPlanDetailedResponseDto,
  ];

  @override
  final String wireName = r'PaymentPlanDetailedResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PaymentPlanDetailedResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'total_amount';
    yield serializers.serialize(
      object.totalAmount,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(PaymentPlanDetailedResponseDtoStatusEnum),
    );
    yield r'student';
    yield serializers.serialize(
      object.student,
      specifiedType: const FullType(PaymentPlanStudentResponseDto),
    );
    yield r'installments';
    yield serializers.serialize(
      object.installments,
      specifiedType: const FullType(BuiltList, [
        FullType(PaymentPlanInstallmentResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PaymentPlanDetailedResponseDto object, {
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
    required PaymentPlanDetailedResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'total_amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalAmount = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PaymentPlanDetailedResponseDtoStatusEnum,
                    ),
                  )
                  as PaymentPlanDetailedResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'student':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PaymentPlanStudentResponseDto,
                    ),
                  )
                  as PaymentPlanStudentResponseDto;
          result.student.replace(valueDes);
          break;
        case r'installments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PaymentPlanInstallmentResponseDto),
                    ]),
                  )
                  as BuiltList<PaymentPlanInstallmentResponseDto>;
          result.installments.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PaymentPlanDetailedResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PaymentPlanDetailedResponseDtoBuilder();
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

class PaymentPlanDetailedResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'active')
  static const PaymentPlanDetailedResponseDtoStatusEnum active =
      _$paymentPlanDetailedResponseDtoStatusEnum_active;
  @BuiltValueEnumConst(wireName: r'completed')
  static const PaymentPlanDetailedResponseDtoStatusEnum completed =
      _$paymentPlanDetailedResponseDtoStatusEnum_completed;
  @BuiltValueEnumConst(wireName: r'cancelled')
  static const PaymentPlanDetailedResponseDtoStatusEnum cancelled =
      _$paymentPlanDetailedResponseDtoStatusEnum_cancelled;

  static Serializer<PaymentPlanDetailedResponseDtoStatusEnum> get serializer =>
      _$paymentPlanDetailedResponseDtoStatusEnumSerializer;

  const PaymentPlanDetailedResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<PaymentPlanDetailedResponseDtoStatusEnum> get values =>
      _$paymentPlanDetailedResponseDtoStatusEnumValues;
  static PaymentPlanDetailedResponseDtoStatusEnum valueOf(String name) =>
      _$paymentPlanDetailedResponseDtoStatusEnumValueOf(name);
}
