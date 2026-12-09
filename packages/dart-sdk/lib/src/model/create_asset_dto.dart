//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_asset_dto.g.dart';

/// CreateAssetDto
///
/// Properties:
/// * [assetName] - Asset name
/// * [description] - Asset description
/// * [assetCode] - Asset code
/// * [serialNumber] - Serial number
/// * [barcode] - Barcode (unique within the school)
/// * [manufacturer] - Manufacturer
/// * [model] - Model
/// * [purchaseDate] - Purchase date
/// * [purchasePrice] - Exact decimal purchase price
/// * [purchaseCurrency] - ISO-4217 currency code of purchase_price
/// * [supplier] - Supplier
/// * [location] - Location
/// * [status] - Status
/// * [condition] - Condition
/// * [assetCategoryId] - Asset category ID
/// * [organizationId] - Organization ID
@BuiltValue()
abstract class CreateAssetDto
    implements Built<CreateAssetDto, CreateAssetDtoBuilder> {
  /// Asset name
  @BuiltValueField(wireName: r'asset_name')
  String get assetName;

  /// Asset description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Asset code
  @BuiltValueField(wireName: r'asset_code')
  String? get assetCode;

  /// Serial number
  @BuiltValueField(wireName: r'serial_number')
  String? get serialNumber;

  /// Barcode (unique within the school)
  @BuiltValueField(wireName: r'barcode')
  String? get barcode;

  /// Manufacturer
  @BuiltValueField(wireName: r'manufacturer')
  String? get manufacturer;

  /// Model
  @BuiltValueField(wireName: r'model')
  String? get model;

  /// Purchase date
  @BuiltValueField(wireName: r'purchase_date')
  String? get purchaseDate;

  /// Exact decimal purchase price
  @BuiltValueField(wireName: r'purchase_price')
  String? get purchasePrice;

  /// ISO-4217 currency code of purchase_price
  @BuiltValueField(wireName: r'purchase_currency')
  String? get purchaseCurrency;

  /// Supplier
  @BuiltValueField(wireName: r'supplier')
  String? get supplier;

  /// Location
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Condition
  @BuiltValueField(wireName: r'condition')
  String? get condition;

  /// Asset category ID
  @BuiltValueField(wireName: r'asset_category_id')
  String? get assetCategoryId;

  /// Organization ID
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  CreateAssetDto._();

  factory CreateAssetDto([void updates(CreateAssetDtoBuilder b)]) =
      _$CreateAssetDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAssetDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAssetDto> get serializer =>
      _$CreateAssetDtoSerializer();
}

class _$CreateAssetDtoSerializer
    implements PrimitiveSerializer<CreateAssetDto> {
  @override
  final Iterable<Type> types = const [CreateAssetDto, _$CreateAssetDto];

  @override
  final String wireName = r'CreateAssetDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateAssetDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'asset_name';
    yield serializers.serialize(
      object.assetName,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.assetCode != null) {
      yield r'asset_code';
      yield serializers.serialize(
        object.assetCode,
        specifiedType: const FullType(String),
      );
    }
    if (object.serialNumber != null) {
      yield r'serial_number';
      yield serializers.serialize(
        object.serialNumber,
        specifiedType: const FullType(String),
      );
    }
    if (object.barcode != null) {
      yield r'barcode';
      yield serializers.serialize(
        object.barcode,
        specifiedType: const FullType(String),
      );
    }
    if (object.manufacturer != null) {
      yield r'manufacturer';
      yield serializers.serialize(
        object.manufacturer,
        specifiedType: const FullType(String),
      );
    }
    if (object.model != null) {
      yield r'model';
      yield serializers.serialize(
        object.model,
        specifiedType: const FullType(String),
      );
    }
    if (object.purchaseDate != null) {
      yield r'purchase_date';
      yield serializers.serialize(
        object.purchaseDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.purchasePrice != null) {
      yield r'purchase_price';
      yield serializers.serialize(
        object.purchasePrice,
        specifiedType: const FullType(String),
      );
    }
    if (object.purchaseCurrency != null) {
      yield r'purchase_currency';
      yield serializers.serialize(
        object.purchaseCurrency,
        specifiedType: const FullType(String),
      );
    }
    if (object.supplier != null) {
      yield r'supplier';
      yield serializers.serialize(
        object.supplier,
        specifiedType: const FullType(String),
      );
    }
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.condition != null) {
      yield r'condition';
      yield serializers.serialize(
        object.condition,
        specifiedType: const FullType(String),
      );
    }
    if (object.assetCategoryId != null) {
      yield r'asset_category_id';
      yield serializers.serialize(
        object.assetCategoryId,
        specifiedType: const FullType(String),
      );
    }
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateAssetDto object, {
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
    required CreateAssetDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'asset_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetName = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'asset_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetCode = valueDes;
          break;
        case r'serial_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.serialNumber = valueDes;
          break;
        case r'barcode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.barcode = valueDes;
          break;
        case r'manufacturer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.manufacturer = valueDes;
          break;
        case r'model':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.model = valueDes;
          break;
        case r'purchase_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purchaseDate = valueDes;
          break;
        case r'purchase_price':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purchasePrice = valueDes;
          break;
        case r'purchase_currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purchaseCurrency = valueDes;
          break;
        case r'supplier':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supplier = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'condition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.condition = valueDes;
          break;
        case r'asset_category_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetCategoryId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateAssetDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateAssetDtoBuilder();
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
