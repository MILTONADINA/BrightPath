//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'maintenance_meter_reading_dto.g.dart';

/// MaintenanceMeterReadingDto
///
/// Properties:
/// * [meter]
/// * [value] - Exact decimal string
/// * [unit]
@BuiltValue()
abstract class MaintenanceMeterReadingDto
    implements
        Built<MaintenanceMeterReadingDto, MaintenanceMeterReadingDtoBuilder> {
  @BuiltValueField(wireName: r'meter')
  String get meter;

  /// Exact decimal string
  @BuiltValueField(wireName: r'value')
  String get value;

  @BuiltValueField(wireName: r'unit')
  String get unit;

  MaintenanceMeterReadingDto._();

  factory MaintenanceMeterReadingDto([
    void updates(MaintenanceMeterReadingDtoBuilder b),
  ]) = _$MaintenanceMeterReadingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MaintenanceMeterReadingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MaintenanceMeterReadingDto> get serializer =>
      _$MaintenanceMeterReadingDtoSerializer();
}

class _$MaintenanceMeterReadingDtoSerializer
    implements PrimitiveSerializer<MaintenanceMeterReadingDto> {
  @override
  final Iterable<Type> types = const [
    MaintenanceMeterReadingDto,
    _$MaintenanceMeterReadingDto,
  ];

  @override
  final String wireName = r'MaintenanceMeterReadingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MaintenanceMeterReadingDto object, {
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
    MaintenanceMeterReadingDto object, {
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
    required MaintenanceMeterReadingDtoBuilder result,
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
  MaintenanceMeterReadingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MaintenanceMeterReadingDtoBuilder();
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
