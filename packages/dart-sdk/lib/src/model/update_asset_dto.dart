//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_asset_dto.g.dart';

/// UpdateAssetDto
///
/// Properties:
/// * [assetName] - Asset name
/// * [description] - Asset description
/// * [assetCode] - Asset code
/// * [serialNumber] - Serial number
/// * [manufacturer] - Manufacturer
/// * [model] - Model
/// * [purchaseDate] - Purchase date
/// * [purchasePrice] - Exact decimal purchase price
/// * [currentValue] - Exact decimal current value
/// * [supplier] - Supplier
/// * [location] - Location
/// * [status] - Status
/// * [condition] - Condition
/// * [assetCategoryId] - Asset category ID
/// * [organizationId] - Organization ID
@BuiltValue()
abstract class UpdateAssetDto
    implements Built<UpdateAssetDto, UpdateAssetDtoBuilder> {
  /// Asset name
  @BuiltValueField(wireName: r'asset_name')
  String? get assetName;

  /// Asset description
  @BuiltValueField(wireName: r'description')
  String? get description;

  /// Asset code
  @BuiltValueField(wireName: r'asset_code')
  String? get assetCode;

  /// Serial number
  @BuiltValueField(wireName: r'serial_number')
  String? get serialNumber;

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

  /// Exact decimal current value
  @BuiltValueField(wireName: r'current_value')
  String? get currentValue;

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

  UpdateAssetDto._();

  factory UpdateAssetDto([void updates(UpdateAssetDtoBuilder b)]) =
      _$UpdateAssetDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateAssetDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateAssetDto> get serializer =>
      _$UpdateAssetDtoSerializer();
}

class _$UpdateAssetDtoSerializer
    implements PrimitiveSerializer<UpdateAssetDto> {
  @override
  final Iterable<Type> types = const [UpdateAssetDto, _$UpdateAssetDto];

  @override
  final String wireName = r'UpdateAssetDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateAssetDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.assetName != null) {
      yield r'asset_name';
      yield serializers.serialize(
        object.assetName,
        specifiedType: const FullType(String),
      );
    }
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
    if (object.currentValue != null) {
      yield r'current_value';
      yield serializers.serialize(
        object.currentValue,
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
    UpdateAssetDto object, {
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
    required UpdateAssetDtoBuilder result,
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
        case r'current_value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentValue = valueDes;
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
  UpdateAssetDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateAssetDtoBuilder();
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
