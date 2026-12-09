//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_payment_plan_dto.g.dart';

/// CreatePaymentPlanDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [invoiceId] - Invoice this plan settles; installments credit it as they are paid
/// * [totalAmount] - Exact decimal total amount for the plan
/// * [installmentsCount] - Number of installments
/// * [frequency] - Payment frequency
/// * [startDate] - Start date of the plan
/// * [currency] - Optional ISO 4217 assertion; must equal the linked invoice currency
@BuiltValue()
abstract class CreatePaymentPlanDto
    implements Built<CreatePaymentPlanDto, CreatePaymentPlanDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  /// Invoice this plan settles; installments credit it as they are paid
  @BuiltValueField(wireName: r'invoiceId')
  String? get invoiceId;

  /// Exact decimal total amount for the plan
  @BuiltValueField(wireName: r'totalAmount')
  String get totalAmount;

  /// Number of installments
  @BuiltValueField(wireName: r'installmentsCount')
  num get installmentsCount;

  /// Payment frequency
  @BuiltValueField(wireName: r'frequency')
  CreatePaymentPlanDtoFrequencyEnum get frequency;
  // enum frequencyEnum {  monthly,  weekly,  termly,  };

  /// Start date of the plan
  @BuiltValueField(wireName: r'startDate')
  String get startDate;

  /// Optional ISO 4217 assertion; must equal the linked invoice currency
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  CreatePaymentPlanDto._();

  factory CreatePaymentPlanDto([void updates(CreatePaymentPlanDtoBuilder b)]) =
      _$CreatePaymentPlanDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePaymentPlanDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePaymentPlanDto> get serializer =>
      _$CreatePaymentPlanDtoSerializer();
}

class _$CreatePaymentPlanDtoSerializer
    implements PrimitiveSerializer<CreatePaymentPlanDto> {
  @override
  final Iterable<Type> types = const [
    CreatePaymentPlanDto,
    _$CreatePaymentPlanDto,
  ];

  @override
  final String wireName = r'CreatePaymentPlanDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePaymentPlanDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    if (object.invoiceId != null) {
      yield r'invoiceId';
      yield serializers.serialize(
        object.invoiceId,
        specifiedType: const FullType(String),
      );
    }
    yield r'totalAmount';
    yield serializers.serialize(
      object.totalAmount,
      specifiedType: const FullType(String),
    );
    yield r'installmentsCount';
    yield serializers.serialize(
      object.installmentsCount,
      specifiedType: const FullType(num),
    );
    yield r'frequency';
    yield serializers.serialize(
      object.frequency,
      specifiedType: const FullType(CreatePaymentPlanDtoFrequencyEnum),
    );
    yield r'startDate';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(String),
    );
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePaymentPlanDto object, {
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
    required CreatePaymentPlanDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'invoiceId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceId = valueDes;
          break;
        case r'totalAmount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.totalAmount = valueDes;
          break;
        case r'installmentsCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.installmentsCount = valueDes;
          break;
        case r'frequency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreatePaymentPlanDtoFrequencyEnum,
                    ),
                  )
                  as CreatePaymentPlanDtoFrequencyEnum;
          result.frequency = valueDes;
          break;
        case r'startDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePaymentPlanDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePaymentPlanDtoBuilder();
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

class CreatePaymentPlanDtoFrequencyEnum extends EnumClass {
  /// Payment frequency
  @BuiltValueEnumConst(wireName: r'monthly')
  static const CreatePaymentPlanDtoFrequencyEnum monthly =
      _$createPaymentPlanDtoFrequencyEnum_monthly;

  /// Payment frequency
  @BuiltValueEnumConst(wireName: r'weekly')
  static const CreatePaymentPlanDtoFrequencyEnum weekly =
      _$createPaymentPlanDtoFrequencyEnum_weekly;

  /// Payment frequency
  @BuiltValueEnumConst(wireName: r'termly')
  static const CreatePaymentPlanDtoFrequencyEnum termly =
      _$createPaymentPlanDtoFrequencyEnum_termly;

  static Serializer<CreatePaymentPlanDtoFrequencyEnum> get serializer =>
      _$createPaymentPlanDtoFrequencyEnumSerializer;

  const CreatePaymentPlanDtoFrequencyEnum._(String name) : super(name);

  static BuiltSet<CreatePaymentPlanDtoFrequencyEnum> get values =>
      _$createPaymentPlanDtoFrequencyEnumValues;
  static CreatePaymentPlanDtoFrequencyEnum valueOf(String name) =>
      _$createPaymentPlanDtoFrequencyEnumValueOf(name);
}
