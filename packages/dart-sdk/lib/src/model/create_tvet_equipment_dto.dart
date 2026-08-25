//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_tvet_equipment_dto.g.dart';

/// CreateTvetEquipmentDto
///
/// Properties:
/// * [name] - Equipment name
/// * [assetCode] - Asset code
/// * [workshopId] - Workshop id
/// * [status] - Operational status
@BuiltValue()
abstract class CreateTvetEquipmentDto
    implements Built<CreateTvetEquipmentDto, CreateTvetEquipmentDtoBuilder> {
  /// Equipment name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Asset code
  @BuiltValueField(wireName: r'asset_code')
  String get assetCode;

  /// Workshop id
  @BuiltValueField(wireName: r'workshop_id')
  String? get workshopId;

  /// Operational status
  @BuiltValueField(wireName: r'status')
  String? get status;

  CreateTvetEquipmentDto._();

  factory CreateTvetEquipmentDto([
    void updates(CreateTvetEquipmentDtoBuilder b),
  ]) = _$CreateTvetEquipmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateTvetEquipmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateTvetEquipmentDto> get serializer =>
      _$CreateTvetEquipmentDtoSerializer();
}

class _$CreateTvetEquipmentDtoSerializer
    implements PrimitiveSerializer<CreateTvetEquipmentDto> {
  @override
  final Iterable<Type> types = const [
    CreateTvetEquipmentDto,
    _$CreateTvetEquipmentDto,
  ];

  @override
  final String wireName = r'CreateTvetEquipmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateTvetEquipmentDto object, {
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
    if (object.workshopId != null) {
      yield r'workshop_id';
      yield serializers.serialize(
        object.workshopId,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateTvetEquipmentDto object, {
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
    required CreateTvetEquipmentDtoBuilder result,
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
        case r'workshop_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.workshopId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateTvetEquipmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateTvetEquipmentDtoBuilder();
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
