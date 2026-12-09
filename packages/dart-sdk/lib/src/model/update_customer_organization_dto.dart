//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_customer_organization_dto.g.dart';

/// UpdateCustomerOrganizationDto
///
/// Properties:
/// * [name] - Customer organization name
/// * [billingContactEmail] - Billing contact email
/// * [billingContactPhone] - Billing contact phone
/// * [currency] - ISO currency code
/// * [isActive]
@BuiltValue()
abstract class UpdateCustomerOrganizationDto
    implements
        Built<
          UpdateCustomerOrganizationDto,
          UpdateCustomerOrganizationDtoBuilder
        > {
  /// Customer organization name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Billing contact email
  @BuiltValueField(wireName: r'billing_contact_email')
  String? get billingContactEmail;

  /// Billing contact phone
  @BuiltValueField(wireName: r'billing_contact_phone')
  String? get billingContactPhone;

  /// ISO currency code
  @BuiltValueField(wireName: r'currency')
  String? get currency;

  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  UpdateCustomerOrganizationDto._();

  factory UpdateCustomerOrganizationDto([
    void updates(UpdateCustomerOrganizationDtoBuilder b),
  ]) = _$UpdateCustomerOrganizationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateCustomerOrganizationDtoBuilder b) => b
    ..currency = 'KES'
    ..isActive = true;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateCustomerOrganizationDto> get serializer =>
      _$UpdateCustomerOrganizationDtoSerializer();
}

class _$UpdateCustomerOrganizationDtoSerializer
    implements PrimitiveSerializer<UpdateCustomerOrganizationDto> {
  @override
  final Iterable<Type> types = const [
    UpdateCustomerOrganizationDto,
    _$UpdateCustomerOrganizationDto,
  ];

  @override
  final String wireName = r'UpdateCustomerOrganizationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateCustomerOrganizationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.billingContactEmail != null) {
      yield r'billing_contact_email';
      yield serializers.serialize(
        object.billingContactEmail,
        specifiedType: const FullType(String),
      );
    }
    if (object.billingContactPhone != null) {
      yield r'billing_contact_phone';
      yield serializers.serialize(
        object.billingContactPhone,
        specifiedType: const FullType(String),
      );
    }
    if (object.currency != null) {
      yield r'currency';
      yield serializers.serialize(
        object.currency,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateCustomerOrganizationDto object, {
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
    required UpdateCustomerOrganizationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'billing_contact_email':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.billingContactEmail = valueDes;
          break;
        case r'billing_contact_phone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.billingContactPhone = valueDes;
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
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UpdateCustomerOrganizationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateCustomerOrganizationDtoBuilder();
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
