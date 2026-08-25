//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_chemical_dto.g.dart';

/// CreateChemicalDto
///
/// Properties:
/// * [name] - Chemical name
/// * [formula] - Chemical formula
/// * [category] - Category
/// * [quantity] - Quantity in stock
/// * [unit] - Unit of measurement
/// * [location] - Storage location
/// * [hazardClass] - Hazard class
/// * [storageRequirements] - Storage requirements
/// * [expiryDate] - Expiry date
/// * [notes] - Notes
@BuiltValue()
abstract class CreateChemicalDto
    implements Built<CreateChemicalDto, CreateChemicalDtoBuilder> {
  /// Chemical name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Chemical formula
  @BuiltValueField(wireName: r'formula')
  String? get formula;

  /// Category
  @BuiltValueField(wireName: r'category')
  String? get category;

  /// Quantity in stock
  @BuiltValueField(wireName: r'quantity')
  num? get quantity;

  /// Unit of measurement
  @BuiltValueField(wireName: r'unit')
  String? get unit;

  /// Storage location
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Hazard class
  @BuiltValueField(wireName: r'hazard_class')
  String? get hazardClass;

  /// Storage requirements
  @BuiltValueField(wireName: r'storage_requirements')
  String? get storageRequirements;

  /// Expiry date
  @BuiltValueField(wireName: r'expiry_date')
  String? get expiryDate;

  /// Notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CreateChemicalDto._();

  factory CreateChemicalDto([void updates(CreateChemicalDtoBuilder b)]) =
      _$CreateChemicalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateChemicalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateChemicalDto> get serializer =>
      _$CreateChemicalDtoSerializer();
}

class _$CreateChemicalDtoSerializer
    implements PrimitiveSerializer<CreateChemicalDto> {
  @override
  final Iterable<Type> types = const [CreateChemicalDto, _$CreateChemicalDto];

  @override
  final String wireName = r'CreateChemicalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateChemicalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.formula != null) {
      yield r'formula';
      yield serializers.serialize(
        object.formula,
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
    if (object.quantity != null) {
      yield r'quantity';
      yield serializers.serialize(
        object.quantity,
        specifiedType: const FullType(num),
      );
    }
    if (object.unit != null) {
      yield r'unit';
      yield serializers.serialize(
        object.unit,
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
    if (object.hazardClass != null) {
      yield r'hazard_class';
      yield serializers.serialize(
        object.hazardClass,
        specifiedType: const FullType(String),
      );
    }
    if (object.storageRequirements != null) {
      yield r'storage_requirements';
      yield serializers.serialize(
        object.storageRequirements,
        specifiedType: const FullType(String),
      );
    }
    if (object.expiryDate != null) {
      yield r'expiry_date';
      yield serializers.serialize(
        object.expiryDate,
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
    CreateChemicalDto object, {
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
    required CreateChemicalDtoBuilder result,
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
        case r'formula':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.formula = valueDes;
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
        case r'quantity':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.quantity = valueDes;
          break;
        case r'unit':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unit = valueDes;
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
        case r'hazard_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.hazardClass = valueDes;
          break;
        case r'storage_requirements':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.storageRequirements = valueDes;
          break;
        case r'expiry_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expiryDate = valueDes;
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
  CreateChemicalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateChemicalDtoBuilder();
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
