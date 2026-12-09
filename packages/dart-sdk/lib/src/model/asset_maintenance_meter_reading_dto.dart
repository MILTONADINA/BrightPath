//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_maintenance_meter_reading_dto.g.dart';

/// AssetMaintenanceMeterReadingDto
///
/// Properties:
/// * [meter]
/// * [value]
/// * [unit]
@BuiltValue()
abstract class AssetMaintenanceMeterReadingDto
    implements
        Built<
          AssetMaintenanceMeterReadingDto,
          AssetMaintenanceMeterReadingDtoBuilder
        > {
  @BuiltValueField(wireName: r'meter')
  String get meter;

  @BuiltValueField(wireName: r'value')
  String get value;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  AssetMaintenanceMeterReadingDto._();

  factory AssetMaintenanceMeterReadingDto([
    void updates(AssetMaintenanceMeterReadingDtoBuilder b),
  ]) = _$AssetMaintenanceMeterReadingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetMaintenanceMeterReadingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetMaintenanceMeterReadingDto> get serializer =>
      _$AssetMaintenanceMeterReadingDtoSerializer();
}

class _$AssetMaintenanceMeterReadingDtoSerializer
    implements PrimitiveSerializer<AssetMaintenanceMeterReadingDto> {
  @override
  final Iterable<Type> types = const [
    AssetMaintenanceMeterReadingDto,
    _$AssetMaintenanceMeterReadingDto,
  ];

  @override
  final String wireName = r'AssetMaintenanceMeterReadingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetMaintenanceMeterReadingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'meter';
    yield serializers.serialize(
      object.meter,
      specifiedType: const FullType(String),
    );
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield serializers.serialize(
      object.unit,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetMaintenanceMeterReadingDto object, {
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
    required AssetMaintenanceMeterReadingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'meter':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.meter = valueDes;
          break;
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.value = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetMaintenanceMeterReadingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetMaintenanceMeterReadingDtoBuilder();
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
