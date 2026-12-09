//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_equipment_dto.g.dart';

/// UpdateEquipmentDto
///
/// Properties:
/// * [name] - Equipment name
/// * [assetCode] - Asset code
/// * [category] - Category
/// * [status] - Status
/// * [location] - Location
/// * [notes] - Notes
@BuiltValue()
abstract class UpdateEquipmentDto
    implements Built<UpdateEquipmentDto, UpdateEquipmentDtoBuilder> {
  /// Equipment name
  @BuiltValueField(wireName: r'name')
  String? get name;

  /// Asset code
  @BuiltValueField(wireName: r'asset_code')
  String? get assetCode;

  /// Category
  @BuiltValueField(wireName: r'category')
  String? get category;

  /// Status
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Location
  @BuiltValueField(wireName: r'location')
  String? get location;

  /// Notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  UpdateEquipmentDto._();

  factory UpdateEquipmentDto([void updates(UpdateEquipmentDtoBuilder b)]) =
      _$UpdateEquipmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateEquipmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateEquipmentDto> get serializer =>
      _$UpdateEquipmentDtoSerializer();
}

class _$UpdateEquipmentDtoSerializer
    implements PrimitiveSerializer<UpdateEquipmentDto> {
  @override
  final Iterable<Type> types = const [UpdateEquipmentDto, _$UpdateEquipmentDto];

  @override
  final String wireName = r'UpdateEquipmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateEquipmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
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
    UpdateEquipmentDto object, {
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
    required UpdateEquipmentDtoBuilder result,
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
  UpdateEquipmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateEquipmentDtoBuilder();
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
