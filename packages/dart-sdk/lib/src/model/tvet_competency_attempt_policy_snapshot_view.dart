//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_attempt_policy_snapshot_view.g.dart';

/// TvetCompetencyAttemptPolicySnapshotView
///
/// Properties:
/// * [maxAttempts]
/// * [windowDays]
/// * [minIntervalDays]
/// * [costRequired]
/// * [safetyPreconditions]
/// * [appealRoute]
/// * [remedialSupport]
/// * [costSettlementRef]
/// * [safetyConfirmed]
@BuiltValue()
abstract class TvetCompetencyAttemptPolicySnapshotView
    implements
        Built<
          TvetCompetencyAttemptPolicySnapshotView,
          TvetCompetencyAttemptPolicySnapshotViewBuilder
        > {
  @BuiltValueField(wireName: r'maxAttempts')
  int? get maxAttempts;

  @BuiltValueField(wireName: r'windowDays')
  int? get windowDays;

  @BuiltValueField(wireName: r'minIntervalDays')
  int? get minIntervalDays;

  @BuiltValueField(wireName: r'costRequired')
  bool get costRequired;

  @BuiltValueField(wireName: r'safetyPreconditions')
  BuiltList<String> get safetyPreconditions;

  @BuiltValueField(wireName: r'appealRoute')
  String? get appealRoute;

  @BuiltValueField(wireName: r'remedialSupport')
  String? get remedialSupport;

  @BuiltValueField(wireName: r'costSettlementRef')
  String? get costSettlementRef;

  @BuiltValueField(wireName: r'safetyConfirmed')
  BuiltList<String> get safetyConfirmed;

  TvetCompetencyAttemptPolicySnapshotView._();

  factory TvetCompetencyAttemptPolicySnapshotView([
    void updates(TvetCompetencyAttemptPolicySnapshotViewBuilder b),
  ]) = _$TvetCompetencyAttemptPolicySnapshotView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyAttemptPolicySnapshotViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyAttemptPolicySnapshotView> get serializer =>
      _$TvetCompetencyAttemptPolicySnapshotViewSerializer();
}

class _$TvetCompetencyAttemptPolicySnapshotViewSerializer
    implements PrimitiveSerializer<TvetCompetencyAttemptPolicySnapshotView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyAttemptPolicySnapshotView,
    _$TvetCompetencyAttemptPolicySnapshotView,
  ];

  @override
  final String wireName = r'TvetCompetencyAttemptPolicySnapshotView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyAttemptPolicySnapshotView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'maxAttempts';
    yield object.maxAttempts == null
        ? null
        : serializers.serialize(
            object.maxAttempts,
            specifiedType: const FullType.nullable(int),
          );
    yield r'windowDays';
    yield object.windowDays == null
        ? null
        : serializers.serialize(
            object.windowDays,
            specifiedType: const FullType.nullable(int),
          );
    yield r'minIntervalDays';
    yield object.minIntervalDays == null
        ? null
        : serializers.serialize(
            object.minIntervalDays,
            specifiedType: const FullType.nullable(int),
          );
    yield r'costRequired';
    yield serializers.serialize(
      object.costRequired,
      specifiedType: const FullType(bool),
    );
    yield r'safetyPreconditions';
    yield serializers.serialize(
      object.safetyPreconditions,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'appealRoute';
    yield object.appealRoute == null
        ? null
        : serializers.serialize(
            object.appealRoute,
            specifiedType: const FullType.nullable(String),
          );
    yield r'remedialSupport';
    yield object.remedialSupport == null
        ? null
        : serializers.serialize(
            object.remedialSupport,
            specifiedType: const FullType.nullable(String),
          );
    yield r'costSettlementRef';
    yield object.costSettlementRef == null
        ? null
        : serializers.serialize(
            object.costSettlementRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'safetyConfirmed';
    yield serializers.serialize(
      object.safetyConfirmed,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyAttemptPolicySnapshotView object, {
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
    required TvetCompetencyAttemptPolicySnapshotViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'maxAttempts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.maxAttempts = valueDes;
          break;
        case r'windowDays':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.windowDays = valueDes;
          break;
        case r'minIntervalDays':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.minIntervalDays = valueDes;
          break;
        case r'costRequired':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.costRequired = valueDes;
          break;
        case r'safetyPreconditions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.safetyPreconditions.replace(valueDes);
          break;
        case r'appealRoute':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.appealRoute = valueDes;
          break;
        case r'remedialSupport':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.remedialSupport = valueDes;
          break;
        case r'costSettlementRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.costSettlementRef = valueDes;
          break;
        case r'safetyConfirmed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.safetyConfirmed.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyAttemptPolicySnapshotView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyAttemptPolicySnapshotViewBuilder();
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
