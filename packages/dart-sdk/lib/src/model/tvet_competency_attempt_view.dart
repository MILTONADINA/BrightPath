//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tvet_competency_component_outcome_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_competency_attempt_policy_snapshot_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_attempt_view.g.dart';

/// TvetCompetencyAttemptView
///
/// Properties:
/// * [id]
/// * [studentId]
/// * [unitVersionId]
/// * [ruleVersionId]
/// * [attemptNo]
/// * [policySnapshot]
/// * [supportOffered]
/// * [appealState]
/// * [openedBy]
/// * [openedAt]
/// * [outcomes] - Empty on the first write; a replay returns the outcomes
@BuiltValue()
abstract class TvetCompetencyAttemptView
    implements
        Built<TvetCompetencyAttemptView, TvetCompetencyAttemptViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'unit_version_id')
  String get unitVersionId;

  @BuiltValueField(wireName: r'rule_version_id')
  String get ruleVersionId;

  @BuiltValueField(wireName: r'attempt_no')
  int get attemptNo;

  @BuiltValueField(wireName: r'policy_snapshot')
  TvetCompetencyAttemptPolicySnapshotView get policySnapshot;

  @BuiltValueField(wireName: r'support_offered')
  String? get supportOffered;

  @BuiltValueField(wireName: r'appeal_state')
  String get appealState;

  @BuiltValueField(wireName: r'opened_by')
  String get openedBy;

  @BuiltValueField(wireName: r'opened_at')
  DateTime get openedAt;

  /// Empty on the first write; a replay returns the outcomes
  @BuiltValueField(wireName: r'outcomes')
  BuiltList<TvetCompetencyComponentOutcomeView> get outcomes;

  TvetCompetencyAttemptView._();

  factory TvetCompetencyAttemptView([
    void updates(TvetCompetencyAttemptViewBuilder b),
  ]) = _$TvetCompetencyAttemptView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyAttemptViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyAttemptView> get serializer =>
      _$TvetCompetencyAttemptViewSerializer();
}

class _$TvetCompetencyAttemptViewSerializer
    implements PrimitiveSerializer<TvetCompetencyAttemptView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyAttemptView,
    _$TvetCompetencyAttemptView,
  ];

  @override
  final String wireName = r'TvetCompetencyAttemptView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyAttemptView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'unit_version_id';
    yield serializers.serialize(
      object.unitVersionId,
      specifiedType: const FullType(String),
    );
    yield r'rule_version_id';
    yield serializers.serialize(
      object.ruleVersionId,
      specifiedType: const FullType(String),
    );
    yield r'attempt_no';
    yield serializers.serialize(
      object.attemptNo,
      specifiedType: const FullType(int),
    );
    yield r'policy_snapshot';
    yield serializers.serialize(
      object.policySnapshot,
      specifiedType: const FullType(TvetCompetencyAttemptPolicySnapshotView),
    );
    yield r'support_offered';
    yield object.supportOffered == null
        ? null
        : serializers.serialize(
            object.supportOffered,
            specifiedType: const FullType.nullable(String),
          );
    yield r'appeal_state';
    yield serializers.serialize(
      object.appealState,
      specifiedType: const FullType(String),
    );
    yield r'opened_by';
    yield serializers.serialize(
      object.openedBy,
      specifiedType: const FullType(String),
    );
    yield r'opened_at';
    yield serializers.serialize(
      object.openedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'outcomes';
    yield serializers.serialize(
      object.outcomes,
      specifiedType: const FullType(BuiltList, [
        FullType(TvetCompetencyComponentOutcomeView),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyAttemptView object, {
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
    required TvetCompetencyAttemptViewBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'unit_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitVersionId = valueDes;
          break;
        case r'rule_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ruleVersionId = valueDes;
          break;
        case r'attempt_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.attemptNo = valueDes;
          break;
        case r'policy_snapshot':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetCompetencyAttemptPolicySnapshotView,
                    ),
                  )
                  as TvetCompetencyAttemptPolicySnapshotView;
          result.policySnapshot.replace(valueDes);
          break;
        case r'support_offered':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supportOffered = valueDes;
          break;
        case r'appeal_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealState = valueDes;
          break;
        case r'opened_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.openedBy = valueDes;
          break;
        case r'opened_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.openedAt = valueDes;
          break;
        case r'outcomes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TvetCompetencyComponentOutcomeView),
                    ]),
                  )
                  as BuiltList<TvetCompetencyComponentOutcomeView>;
          result.outcomes.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyAttemptView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyAttemptViewBuilder();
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
