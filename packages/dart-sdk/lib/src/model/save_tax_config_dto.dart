//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'save_tax_config_dto.g.dart';

/// SaveTaxConfigDto
///
/// Properties:
/// * [enabled] - Whether tax is applied to subscription invoices
/// * [type] - Tax type
/// * [rate] - Tax rate percentage (0-100)
/// * [includedInPrice] - Whether the displayed price already includes tax
/// * [taxNumber] - Tax registration number (KRA PIN / Tax ID)
/// * [displayOnInvoice] - Show the tax breakdown on invoices
@BuiltValue()
abstract class SaveTaxConfigDto
    implements Built<SaveTaxConfigDto, SaveTaxConfigDtoBuilder> {
  /// Whether tax is applied to subscription invoices
  @BuiltValueField(wireName: r'enabled')
  bool get enabled;

  /// Tax type
  @BuiltValueField(wireName: r'type')
  SaveTaxConfigDtoTypeEnum get type;
  // enum typeEnum {  vat,  sales,  gst,  custom,  };

  /// Tax rate percentage (0-100)
  @BuiltValueField(wireName: r'rate')
  num get rate;

  /// Whether the displayed price already includes tax
  @BuiltValueField(wireName: r'includedInPrice')
  bool get includedInPrice;

  /// Tax registration number (KRA PIN / Tax ID)
  @BuiltValueField(wireName: r'taxNumber')
  String? get taxNumber;

  /// Show the tax breakdown on invoices
  @BuiltValueField(wireName: r'displayOnInvoice')
  bool get displayOnInvoice;

  SaveTaxConfigDto._();

  factory SaveTaxConfigDto([void updates(SaveTaxConfigDtoBuilder b)]) =
      _$SaveTaxConfigDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaveTaxConfigDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaveTaxConfigDto> get serializer =>
      _$SaveTaxConfigDtoSerializer();
}

class _$SaveTaxConfigDtoSerializer
    implements PrimitiveSerializer<SaveTaxConfigDto> {
  @override
  final Iterable<Type> types = const [SaveTaxConfigDto, _$SaveTaxConfigDto];

  @override
  final String wireName = r'SaveTaxConfigDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaveTaxConfigDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'enabled';
    yield serializers.serialize(
      object.enabled,
      specifiedType: const FullType(bool),
    );
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(SaveTaxConfigDtoTypeEnum),
    );
    yield r'rate';
    yield serializers.serialize(
      object.rate,
      specifiedType: const FullType(num),
    );
    yield r'includedInPrice';
    yield serializers.serialize(
      object.includedInPrice,
      specifiedType: const FullType(bool),
    );
    if (object.taxNumber != null) {
      yield r'taxNumber';
      yield serializers.serialize(
        object.taxNumber,
        specifiedType: const FullType(String),
      );
    }
    yield r'displayOnInvoice';
    yield serializers.serialize(
      object.displayOnInvoice,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaveTaxConfigDto object, {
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
    required SaveTaxConfigDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'enabled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enabled = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(SaveTaxConfigDtoTypeEnum),
                  )
                  as SaveTaxConfigDtoTypeEnum;
          result.type = valueDes;
          break;
        case r'rate':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.rate = valueDes;
          break;
        case r'includedInPrice':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.includedInPrice = valueDes;
          break;
        case r'taxNumber':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.taxNumber = valueDes;
          break;
        case r'displayOnInvoice':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.displayOnInvoice = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaveTaxConfigDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaveTaxConfigDtoBuilder();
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

class SaveTaxConfigDtoTypeEnum extends EnumClass {
  /// Tax type
  @BuiltValueEnumConst(wireName: r'vat')
  static const SaveTaxConfigDtoTypeEnum vat = _$saveTaxConfigDtoTypeEnum_vat;

  /// Tax type
  @BuiltValueEnumConst(wireName: r'sales')
  static const SaveTaxConfigDtoTypeEnum sales =
      _$saveTaxConfigDtoTypeEnum_sales;

  /// Tax type
  @BuiltValueEnumConst(wireName: r'gst')
  static const SaveTaxConfigDtoTypeEnum gst = _$saveTaxConfigDtoTypeEnum_gst;

  /// Tax type
  @BuiltValueEnumConst(wireName: r'custom')
  static const SaveTaxConfigDtoTypeEnum custom =
      _$saveTaxConfigDtoTypeEnum_custom;

  static Serializer<SaveTaxConfigDtoTypeEnum> get serializer =>
      _$saveTaxConfigDtoTypeEnumSerializer;

  const SaveTaxConfigDtoTypeEnum._(String name) : super(name);

  static BuiltSet<SaveTaxConfigDtoTypeEnum> get values =>
      _$saveTaxConfigDtoTypeEnumValues;
  static SaveTaxConfigDtoTypeEnum valueOf(String name) =>
      _$saveTaxConfigDtoTypeEnumValueOf(name);
}
