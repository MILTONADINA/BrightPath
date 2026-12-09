//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_configure_late_policy_dto.g.dart';

/// TertiaryConfigureLatePolicyDto
///
/// Properties:
/// * [intentId]
/// * [baseVersion] - Current late-policy version (0 when none)
/// * [remove] - True removes every grace and late semantic
/// * [graceIntervalMinutes] - Required unless remove
/// * [lateStateMeaning] - Required unless remove
/// * [aggregateConsequence] - Institution wording of any aggregate consequence. Recorded only; the platform applies no late-to-absence conversion.
@BuiltValue()
abstract class TertiaryConfigureLatePolicyDto
    implements
        Built<
          TertiaryConfigureLatePolicyDto,
          TertiaryConfigureLatePolicyDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Current late-policy version (0 when none)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// True removes every grace and late semantic
  @BuiltValueField(wireName: r'remove')
  bool get remove;

  /// Required unless remove
  @BuiltValueField(wireName: r'grace_interval_minutes')
  num? get graceIntervalMinutes;

  /// Required unless remove
  @BuiltValueField(wireName: r'late_state_meaning')
  String? get lateStateMeaning;

  /// Institution wording of any aggregate consequence. Recorded only; the platform applies no late-to-absence conversion.
  @BuiltValueField(wireName: r'aggregate_consequence')
  String? get aggregateConsequence;

  TertiaryConfigureLatePolicyDto._();

  factory TertiaryConfigureLatePolicyDto([
    void updates(TertiaryConfigureLatePolicyDtoBuilder b),
  ]) = _$TertiaryConfigureLatePolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryConfigureLatePolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryConfigureLatePolicyDto> get serializer =>
      _$TertiaryConfigureLatePolicyDtoSerializer();
}

class _$TertiaryConfigureLatePolicyDtoSerializer
    implements PrimitiveSerializer<TertiaryConfigureLatePolicyDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryConfigureLatePolicyDto,
    _$TertiaryConfigureLatePolicyDto,
  ];

  @override
  final String wireName = r'TertiaryConfigureLatePolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryConfigureLatePolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'remove';
    yield serializers.serialize(
      object.remove,
      specifiedType: const FullType(bool),
    );
    if (object.graceIntervalMinutes != null) {
      yield r'grace_interval_minutes';
      yield serializers.serialize(
        object.graceIntervalMinutes,
        specifiedType: const FullType(num),
      );
    }
    if (object.lateStateMeaning != null) {
      yield r'late_state_meaning';
      yield serializers.serialize(
        object.lateStateMeaning,
        specifiedType: const FullType(String),
      );
    }
    if (object.aggregateConsequence != null) {
      yield r'aggregate_consequence';
      yield serializers.serialize(
        object.aggregateConsequence,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryConfigureLatePolicyDto object, {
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
    required TertiaryConfigureLatePolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'remove':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.remove = valueDes;
          break;
        case r'grace_interval_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.graceIntervalMinutes = valueDes;
          break;
        case r'late_state_meaning':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.lateStateMeaning = valueDes;
          break;
        case r'aggregate_consequence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.aggregateConsequence = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryConfigureLatePolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryConfigureLatePolicyDtoBuilder();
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
