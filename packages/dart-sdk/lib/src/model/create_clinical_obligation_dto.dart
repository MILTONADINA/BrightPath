//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_clinical_obligation_dto.g.dart';

/// CreateClinicalObligationDto
///
/// Properties:
/// * [learnerId] - Learner UUID
/// * [encounterId] - Completed clinic encounter for this learner
/// * [intentId] - Client intent id for replay
/// * [serviceItemRef] - Approved clinical service item reference
/// * [currencyCode] - ISO 4217 currency code
/// * [amount] - Positive amount, up to two decimals
/// * [payerRef] - Payer reference (registry)
@BuiltValue()
abstract class CreateClinicalObligationDto
    implements
        Built<CreateClinicalObligationDto, CreateClinicalObligationDtoBuilder> {
  /// Learner UUID
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Completed clinic encounter for this learner
  @BuiltValueField(wireName: r'encounter_id')
  String get encounterId;

  /// Client intent id for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Approved clinical service item reference
  @BuiltValueField(wireName: r'service_item_ref')
  String get serviceItemRef;

  /// ISO 4217 currency code
  @BuiltValueField(wireName: r'currency_code')
  String get currencyCode;

  /// Positive amount, up to two decimals
  @BuiltValueField(wireName: r'amount')
  String get amount;

  /// Payer reference (registry)
  @BuiltValueField(wireName: r'payer_ref')
  String get payerRef;

  CreateClinicalObligationDto._();

  factory CreateClinicalObligationDto([
    void updates(CreateClinicalObligationDtoBuilder b),
  ]) = _$CreateClinicalObligationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateClinicalObligationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateClinicalObligationDto> get serializer =>
      _$CreateClinicalObligationDtoSerializer();
}

class _$CreateClinicalObligationDtoSerializer
    implements PrimitiveSerializer<CreateClinicalObligationDto> {
  @override
  final Iterable<Type> types = const [
    CreateClinicalObligationDto,
    _$CreateClinicalObligationDto,
  ];

  @override
  final String wireName = r'CreateClinicalObligationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateClinicalObligationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'encounter_id';
    yield serializers.serialize(
      object.encounterId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'service_item_ref';
    yield serializers.serialize(
      object.serviceItemRef,
      specifiedType: const FullType(String),
    );
    yield r'currency_code';
    yield serializers.serialize(
      object.currencyCode,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'payer_ref';
    yield serializers.serialize(
      object.payerRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateClinicalObligationDto object, {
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
    required CreateClinicalObligationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'encounter_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.encounterId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'service_item_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.serviceItemRef = valueDes;
          break;
        case r'currency_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currencyCode = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'payer_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.payerRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateClinicalObligationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateClinicalObligationDtoBuilder();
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
