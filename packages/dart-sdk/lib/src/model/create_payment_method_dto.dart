//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_payment_method_dto.g.dart';

/// CreatePaymentMethodDto
///
/// Properties:
/// * [tenantId] - Ignored — tenant is taken from the JWT
/// * [type]
/// * [isDefault] - Make this the default method
/// * [lastFour] - Last four digits
/// * [brand] - Card/wallet brand
/// * [expiryMonth] - Expiry month (1-12)
/// * [expiryYear] - Expiry year (4-digit)
@BuiltValue()
abstract class CreatePaymentMethodDto
    implements Built<CreatePaymentMethodDto, CreatePaymentMethodDtoBuilder> {
  /// Ignored — tenant is taken from the JWT
  @BuiltValueField(wireName: r'tenant_id')
  String? get tenantId;

  @BuiltValueField(wireName: r'type')
  CreatePaymentMethodDtoTypeEnum get type;
  // enum typeEnum {  card,  bank_transfer,  mpesa,  };

  /// Make this the default method
  @BuiltValueField(wireName: r'is_default')
  bool? get isDefault;

  /// Last four digits
  @BuiltValueField(wireName: r'last_four')
  String? get lastFour;

  /// Card/wallet brand
  @BuiltValueField(wireName: r'brand')
  String? get brand;

  /// Expiry month (1-12)
  @BuiltValueField(wireName: r'expiry_month')
  num? get expiryMonth;

  /// Expiry year (4-digit)
  @BuiltValueField(wireName: r'expiry_year')
  num? get expiryYear;

  CreatePaymentMethodDto._();

  factory CreatePaymentMethodDto([
    void updates(CreatePaymentMethodDtoBuilder b),
  ]) = _$CreatePaymentMethodDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePaymentMethodDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePaymentMethodDto> get serializer =>
      _$CreatePaymentMethodDtoSerializer();
}

class _$CreatePaymentMethodDtoSerializer
    implements PrimitiveSerializer<CreatePaymentMethodDto> {
  @override
  final Iterable<Type> types = const [
    CreatePaymentMethodDto,
    _$CreatePaymentMethodDto,
  ];

  @override
  final String wireName = r'CreatePaymentMethodDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePaymentMethodDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.tenantId != null) {
      yield r'tenant_id';
      yield serializers.serialize(
        object.tenantId,
        specifiedType: const FullType(String),
      );
    }
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(CreatePaymentMethodDtoTypeEnum),
    );
    if (object.isDefault != null) {
      yield r'is_default';
      yield serializers.serialize(
        object.isDefault,
        specifiedType: const FullType(bool),
      );
    }
    if (object.lastFour != null) {
      yield r'last_four';
      yield serializers.serialize(
        object.lastFour,
        specifiedType: const FullType(String),
      );
    }
    if (object.brand != null) {
      yield r'brand';
      yield serializers.serialize(
        object.brand,
        specifiedType: const FullType(String),
      );
    }
    if (object.expiryMonth != null) {
      yield r'expiry_month';
      yield serializers.serialize(
        object.expiryMonth,
        specifiedType: const FullType(num),
      );
    }
    if (object.expiryYear != null) {
      yield r'expiry_year';
      yield serializers.serialize(
        object.expiryYear,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePaymentMethodDto object, {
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
    required CreatePaymentMethodDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreatePaymentMethodDtoTypeEnum,
                    ),
                  )
                  as CreatePaymentMethodDtoTypeEnum;
          result.type = valueDes;
          break;
        case r'is_default':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isDefault = valueDes;
          break;
        case r'last_four':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lastFour = valueDes;
          break;
        case r'brand':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.brand = valueDes;
          break;
        case r'expiry_month':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expiryMonth = valueDes;
          break;
        case r'expiry_year':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expiryYear = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePaymentMethodDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePaymentMethodDtoBuilder();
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

class CreatePaymentMethodDtoTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'card')
  static const CreatePaymentMethodDtoTypeEnum card =
      _$createPaymentMethodDtoTypeEnum_card;
  @BuiltValueEnumConst(wireName: r'bank_transfer')
  static const CreatePaymentMethodDtoTypeEnum bankTransfer =
      _$createPaymentMethodDtoTypeEnum_bankTransfer;
  @BuiltValueEnumConst(wireName: r'mpesa')
  static const CreatePaymentMethodDtoTypeEnum mpesa =
      _$createPaymentMethodDtoTypeEnum_mpesa;

  static Serializer<CreatePaymentMethodDtoTypeEnum> get serializer =>
      _$createPaymentMethodDtoTypeEnumSerializer;

  const CreatePaymentMethodDtoTypeEnum._(String name) : super(name);

  static BuiltSet<CreatePaymentMethodDtoTypeEnum> get values =>
      _$createPaymentMethodDtoTypeEnumValues;
  static CreatePaymentMethodDtoTypeEnum valueOf(String name) =>
      _$createPaymentMethodDtoTypeEnumValueOf(name);
}
