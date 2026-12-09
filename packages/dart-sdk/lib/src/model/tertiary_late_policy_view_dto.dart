//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_late_policy_view_dto.g.dart';

/// TertiaryLatePolicyViewDto
///
/// Properties:
/// * [sessionPolicyId]
/// * [versionNo] - 0 when no late policy was ever configured
/// * [lateSemanticsActive] - False means no grace and no late state anywhere
/// * [graceIntervalMinutes]
/// * [lateStateMeaning]
/// * [aggregateConsequence]
/// * [supersedesId]
@BuiltValue()
abstract class TertiaryLatePolicyViewDto
    implements
        Built<TertiaryLatePolicyViewDto, TertiaryLatePolicyViewDtoBuilder> {
  @BuiltValueField(wireName: r'session_policy_id')
  String get sessionPolicyId;

  /// 0 when no late policy was ever configured
  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  /// False means no grace and no late state anywhere
  @BuiltValueField(wireName: r'late_semantics_active')
  bool get lateSemanticsActive;

  @BuiltValueField(wireName: r'grace_interval_minutes')
  JsonObject? get graceIntervalMinutes;

  @BuiltValueField(wireName: r'late_state_meaning')
  String? get lateStateMeaning;

  @BuiltValueField(wireName: r'aggregate_consequence')
  String? get aggregateConsequence;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  TertiaryLatePolicyViewDto._();

  factory TertiaryLatePolicyViewDto([
    void updates(TertiaryLatePolicyViewDtoBuilder b),
  ]) = _$TertiaryLatePolicyViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryLatePolicyViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryLatePolicyViewDto> get serializer =>
      _$TertiaryLatePolicyViewDtoSerializer();
}

class _$TertiaryLatePolicyViewDtoSerializer
    implements PrimitiveSerializer<TertiaryLatePolicyViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryLatePolicyViewDto,
    _$TertiaryLatePolicyViewDto,
  ];

  @override
  final String wireName = r'TertiaryLatePolicyViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryLatePolicyViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'session_policy_id';
    yield serializers.serialize(
      object.sessionPolicyId,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'late_semantics_active';
    yield serializers.serialize(
      object.lateSemanticsActive,
      specifiedType: const FullType(bool),
    );
    yield r'grace_interval_minutes';
    yield object.graceIntervalMinutes == null
        ? null
        : serializers.serialize(
            object.graceIntervalMinutes,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'late_state_meaning';
    yield object.lateStateMeaning == null
        ? null
        : serializers.serialize(
            object.lateStateMeaning,
            specifiedType: const FullType.nullable(String),
          );
    yield r'aggregate_consequence';
    yield object.aggregateConsequence == null
        ? null
        : serializers.serialize(
            object.aggregateConsequence,
            specifiedType: const FullType.nullable(String),
          );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryLatePolicyViewDto object, {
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
    required TertiaryLatePolicyViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'session_policy_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sessionPolicyId = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'late_semantics_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.lateSemanticsActive = valueDes;
          break;
        case r'grace_interval_minutes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.graceIntervalMinutes = valueDes;
          break;
        case r'late_state_meaning':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.lateStateMeaning = valueDes;
          break;
        case r'aggregate_consequence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.aggregateConsequence = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryLatePolicyViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryLatePolicyViewDtoBuilder();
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
