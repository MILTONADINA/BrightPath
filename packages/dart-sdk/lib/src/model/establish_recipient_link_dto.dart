//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'establish_recipient_link_dto.g.dart';

/// EstablishRecipientLinkDto
///
/// Properties:
/// * [organizationId] - The acting school; it narrows what may be changed
/// * [intentId] - Idempotency key for this relationship
/// * [learnerRef] - Learner (student id)
/// * [personRef] - Guardian or payer (guardian id)
/// * [purpose]
/// * [effectiveFrom] - Start of the effective interval (ISO 8601)
@BuiltValue()
abstract class EstablishRecipientLinkDto
    implements
        Built<EstablishRecipientLinkDto, EstablishRecipientLinkDtoBuilder> {
  /// The acting school; it narrows what may be changed
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Idempotency key for this relationship
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Learner (student id)
  @BuiltValueField(wireName: r'learner_ref')
  String get learnerRef;

  /// Guardian or payer (guardian id)
  @BuiltValueField(wireName: r'person_ref')
  String get personRef;

  @BuiltValueField(wireName: r'purpose')
  EstablishRecipientLinkDtoPurposeEnum get purpose;
  // enum purposeEnum {  guardian_messaging,  payer_notices,  pickup_coordination,  emergency_contact,  };

  /// Start of the effective interval (ISO 8601)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  EstablishRecipientLinkDto._();

  factory EstablishRecipientLinkDto(
          [void updates(EstablishRecipientLinkDtoBuilder b)]) =
      _$EstablishRecipientLinkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EstablishRecipientLinkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EstablishRecipientLinkDto> get serializer =>
      _$EstablishRecipientLinkDtoSerializer();
}

class _$EstablishRecipientLinkDtoSerializer
    implements PrimitiveSerializer<EstablishRecipientLinkDto> {
  @override
  final Iterable<Type> types = const [
    EstablishRecipientLinkDto,
    _$EstablishRecipientLinkDto
  ];

  @override
  final String wireName = r'EstablishRecipientLinkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EstablishRecipientLinkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_ref';
    yield serializers.serialize(
      object.learnerRef,
      specifiedType: const FullType(String),
    );
    yield r'person_ref';
    yield serializers.serialize(
      object.personRef,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(EstablishRecipientLinkDtoPurposeEnum),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EstablishRecipientLinkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required EstablishRecipientLinkDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'learner_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learnerRef = valueDes;
          break;
        case r'person_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.personRef = valueDes;
          break;
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(EstablishRecipientLinkDtoPurposeEnum),
          ) as EstablishRecipientLinkDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EstablishRecipientLinkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EstablishRecipientLinkDtoBuilder();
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

class EstablishRecipientLinkDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'guardian_messaging')
  static const EstablishRecipientLinkDtoPurposeEnum guardianMessaging =
      _$establishRecipientLinkDtoPurposeEnum_guardianMessaging;
  @BuiltValueEnumConst(wireName: r'payer_notices')
  static const EstablishRecipientLinkDtoPurposeEnum payerNotices =
      _$establishRecipientLinkDtoPurposeEnum_payerNotices;
  @BuiltValueEnumConst(wireName: r'pickup_coordination')
  static const EstablishRecipientLinkDtoPurposeEnum pickupCoordination =
      _$establishRecipientLinkDtoPurposeEnum_pickupCoordination;
  @BuiltValueEnumConst(wireName: r'emergency_contact')
  static const EstablishRecipientLinkDtoPurposeEnum emergencyContact =
      _$establishRecipientLinkDtoPurposeEnum_emergencyContact;

  static Serializer<EstablishRecipientLinkDtoPurposeEnum> get serializer =>
      _$establishRecipientLinkDtoPurposeEnumSerializer;

  const EstablishRecipientLinkDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<EstablishRecipientLinkDtoPurposeEnum> get values =>
      _$establishRecipientLinkDtoPurposeEnumValues;
  static EstablishRecipientLinkDtoPurposeEnum valueOf(String name) =>
      _$establishRecipientLinkDtoPurposeEnumValueOf(name);
}
