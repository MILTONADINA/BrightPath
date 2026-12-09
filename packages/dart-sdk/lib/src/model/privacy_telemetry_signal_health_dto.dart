//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/privacy_telemetry_signal_slo_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/privacy_telemetry_signal_health_state_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_telemetry_signal_health_dto.g.dart';

/// PrivacyTelemetrySignalHealthDto
///
/// Properties:
/// * [signal]
/// * [journey]
/// * [inventory]
/// * [missingFields]
/// * [health]
/// * [slo]
@BuiltValue()
abstract class PrivacyTelemetrySignalHealthDto
    implements
        Built<
          PrivacyTelemetrySignalHealthDto,
          PrivacyTelemetrySignalHealthDtoBuilder
        > {
  @BuiltValueField(wireName: r'signal')
  String get signal;

  @BuiltValueField(wireName: r'journey')
  String get journey;

  @BuiltValueField(wireName: r'inventory')
  PrivacyTelemetrySignalHealthDtoInventoryEnum get inventory;
  // enum inventoryEnum {  READY,  INCOMPLETE,  };

  @BuiltValueField(wireName: r'missingFields')
  BuiltList<String> get missingFields;

  @BuiltValueField(wireName: r'health')
  PrivacyTelemetrySignalHealthStateDto get health;

  @BuiltValueField(wireName: r'slo')
  PrivacyTelemetrySignalSloDto get slo;

  PrivacyTelemetrySignalHealthDto._();

  factory PrivacyTelemetrySignalHealthDto([
    void updates(PrivacyTelemetrySignalHealthDtoBuilder b),
  ]) = _$PrivacyTelemetrySignalHealthDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyTelemetrySignalHealthDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyTelemetrySignalHealthDto> get serializer =>
      _$PrivacyTelemetrySignalHealthDtoSerializer();
}

class _$PrivacyTelemetrySignalHealthDtoSerializer
    implements PrimitiveSerializer<PrivacyTelemetrySignalHealthDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyTelemetrySignalHealthDto,
    _$PrivacyTelemetrySignalHealthDto,
  ];

  @override
  final String wireName = r'PrivacyTelemetrySignalHealthDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyTelemetrySignalHealthDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'signal';
    yield serializers.serialize(
      object.signal,
      specifiedType: const FullType(String),
    );
    yield r'journey';
    yield serializers.serialize(
      object.journey,
      specifiedType: const FullType(String),
    );
    yield r'inventory';
    yield serializers.serialize(
      object.inventory,
      specifiedType: const FullType(
        PrivacyTelemetrySignalHealthDtoInventoryEnum,
      ),
    );
    yield r'missingFields';
    yield serializers.serialize(
      object.missingFields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'health';
    yield serializers.serialize(
      object.health,
      specifiedType: const FullType(PrivacyTelemetrySignalHealthStateDto),
    );
    yield r'slo';
    yield serializers.serialize(
      object.slo,
      specifiedType: const FullType(PrivacyTelemetrySignalSloDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyTelemetrySignalHealthDto object, {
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
    required PrivacyTelemetrySignalHealthDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'signal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signal = valueDes;
          break;
        case r'journey':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.journey = valueDes;
          break;
        case r'inventory':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyTelemetrySignalHealthDtoInventoryEnum,
                    ),
                  )
                  as PrivacyTelemetrySignalHealthDtoInventoryEnum;
          result.inventory = valueDes;
          break;
        case r'missingFields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.missingFields.replace(valueDes);
          break;
        case r'health':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyTelemetrySignalHealthStateDto,
                    ),
                  )
                  as PrivacyTelemetrySignalHealthStateDto;
          result.health.replace(valueDes);
          break;
        case r'slo':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(PrivacyTelemetrySignalSloDto),
                  )
                  as PrivacyTelemetrySignalSloDto;
          result.slo.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyTelemetrySignalHealthDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyTelemetrySignalHealthDtoBuilder();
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

class PrivacyTelemetrySignalHealthDtoInventoryEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'READY')
  static const PrivacyTelemetrySignalHealthDtoInventoryEnum READY =
      _$privacyTelemetrySignalHealthDtoInventoryEnum_READY;
  @BuiltValueEnumConst(wireName: r'INCOMPLETE')
  static const PrivacyTelemetrySignalHealthDtoInventoryEnum INCOMPLETE =
      _$privacyTelemetrySignalHealthDtoInventoryEnum_INCOMPLETE;

  static Serializer<PrivacyTelemetrySignalHealthDtoInventoryEnum>
  get serializer => _$privacyTelemetrySignalHealthDtoInventoryEnumSerializer;

  const PrivacyTelemetrySignalHealthDtoInventoryEnum._(String name)
    : super(name);

  static BuiltSet<PrivacyTelemetrySignalHealthDtoInventoryEnum> get values =>
      _$privacyTelemetrySignalHealthDtoInventoryEnumValues;
  static PrivacyTelemetrySignalHealthDtoInventoryEnum valueOf(String name) =>
      _$privacyTelemetrySignalHealthDtoInventoryEnumValueOf(name);
}
