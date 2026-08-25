//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_equipment_dto.g.dart';

/// CreateEquipmentDto
///
/// Properties:
/// * [name] - Equipment name
/// * [assetCode] - Asset code
/// * [organizationId] - Organization ID
/// * [category] - Category
/// * [status] - Equipment status
/// * [location] - Location
/// * [purchaseDate] - Purchase date
/// * [purchasePrice] - Exact decimal purchase price
/// * [warrantyExpiry] - Warranty expiry date
/// * [lastMaintenance] - Last maintenance date
/// * [nextMaintenanceDue] - Next maintenance due date
/// * [notes] - Notes
@BuiltValue()
abstract class CreateEquipmentDto
    implements Built<CreateEquipmentDto, CreateEquipmentDtoBuilder> {
  /// Equipment name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Asset code
  @BuiltValueField(wireName: r'asset_code')
  String get assetCode;

  /// Organization ID
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Category
  @BuiltValueField(wireName: r'category')
  String? get category;

  /// Equipment status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Location
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Purchase date
  @BuiltValueField(wireName: r'purchase_date')
  String? get purchaseDate;

  /// Exact decimal purchase price
  @BuiltValueField(wireName: r'purchase_price')
  String? get purchasePrice;

  /// Warranty expiry date
  @BuiltValueField(wireName: r'warranty_expiry')
  String? get warrantyExpiry;

  /// Last maintenance date
  @BuiltValueField(wireName: r'last_maintenance')
  String? get lastMaintenance;

  /// Next maintenance due date
  @BuiltValueField(wireName: r'next_maintenance_due')
  String? get nextMaintenanceDue;

  /// Notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CreateEquipmentDto._();

  factory CreateEquipmentDto([void updates(CreateEquipmentDtoBuilder b)]) =
      _$CreateEquipmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateEquipmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateEquipmentDto> get serializer =>
      _$CreateEquipmentDtoSerializer();
}

class _$CreateEquipmentDtoSerializer
    implements PrimitiveSerializer<CreateEquipmentDto> {
  @override
  final Iterable<Type> types = const [CreateEquipmentDto, _$CreateEquipmentDto];

  @override
  final String wireName = r'CreateEquipmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateEquipmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'asset_code';
    yield serializers.serialize(
      object.assetCode,
      specifiedType: const FullType(String),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    if (object.category != null) {
      yield r'category';
      yield serializers.serialize(
        object.category,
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
    if (object.location != null) {
      yield r'location';
      yield serializers.serialize(
        object.location,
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
    if (object.warrantyExpiry != null) {
      yield r'warranty_expiry';
      yield serializers.serialize(
        object.warrantyExpiry,
        specifiedType: const FullType(String),
      );
    }
    if (object.lastMaintenance != null) {
      yield r'last_maintenance';
      yield serializers.serialize(
        object.lastMaintenance,
        specifiedType: const FullType(String),
      );
    }
    if (object.nextMaintenanceDue != null) {
      yield r'next_maintenance_due';
      yield serializers.serialize(
        object.nextMaintenanceDue,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateEquipmentDto object, {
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
    required CreateEquipmentDtoBuilder result,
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
        case r'asset_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetCode = valueDes;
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
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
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
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.location = valueDes;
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
        case r'warranty_expiry':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.warrantyExpiry = valueDes;
          break;
        case r'last_maintenance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lastMaintenance = valueDes;
          break;
        case r'next_maintenance_due':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.nextMaintenanceDue = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateEquipmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateEquipmentDtoBuilder();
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
