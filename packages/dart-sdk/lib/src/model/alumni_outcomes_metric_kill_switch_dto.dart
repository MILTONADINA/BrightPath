//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_metric_kill_switch_dto.g.dart';

/// AlumniOutcomesMetricKillSwitchDto
///
/// Properties:
/// * [id]
/// * [killSwitchEngaged]
/// * [version]
@BuiltValue()
abstract class AlumniOutcomesMetricKillSwitchDto
    implements
        Built<
          AlumniOutcomesMetricKillSwitchDto,
          AlumniOutcomesMetricKillSwitchDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kill_switch_engaged')
  bool get killSwitchEngaged;

  @BuiltValueField(wireName: r'version')
  num get version;

  AlumniOutcomesMetricKillSwitchDto._();

  factory AlumniOutcomesMetricKillSwitchDto([
    void updates(AlumniOutcomesMetricKillSwitchDtoBuilder b),
  ]) = _$AlumniOutcomesMetricKillSwitchDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesMetricKillSwitchDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesMetricKillSwitchDto> get serializer =>
      _$AlumniOutcomesMetricKillSwitchDtoSerializer();
}

class _$AlumniOutcomesMetricKillSwitchDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesMetricKillSwitchDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesMetricKillSwitchDto,
    _$AlumniOutcomesMetricKillSwitchDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesMetricKillSwitchDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesMetricKillSwitchDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kill_switch_engaged';
    yield serializers.serialize(
      object.killSwitchEngaged,
      specifiedType: const FullType(bool),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesMetricKillSwitchDto object, {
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
    required AlumniOutcomesMetricKillSwitchDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'kill_switch_engaged':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.killSwitchEngaged = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesMetricKillSwitchDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesMetricKillSwitchDtoBuilder();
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
