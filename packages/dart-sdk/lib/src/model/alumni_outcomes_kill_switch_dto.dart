//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_kill_switch_dto.g.dart';

/// AlumniOutcomesKillSwitchDto
///
/// Properties:
/// * [organizationId]
/// * [expectedVersion]
@BuiltValue()
abstract class AlumniOutcomesKillSwitchDto
    implements
        Built<AlumniOutcomesKillSwitchDto, AlumniOutcomesKillSwitchDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  AlumniOutcomesKillSwitchDto._();

  factory AlumniOutcomesKillSwitchDto([
    void updates(AlumniOutcomesKillSwitchDtoBuilder b),
  ]) = _$AlumniOutcomesKillSwitchDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesKillSwitchDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesKillSwitchDto> get serializer =>
      _$AlumniOutcomesKillSwitchDtoSerializer();
}

class _$AlumniOutcomesKillSwitchDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesKillSwitchDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesKillSwitchDto,
    _$AlumniOutcomesKillSwitchDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesKillSwitchDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesKillSwitchDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesKillSwitchDto object, {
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
    required AlumniOutcomesKillSwitchDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesKillSwitchDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesKillSwitchDtoBuilder();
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
