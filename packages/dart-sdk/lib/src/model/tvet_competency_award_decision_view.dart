//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_award_decision_view.g.dart';

/// TvetCompetencyAwardDecisionView
///
/// Properties:
/// * [id]
/// * [studentId]
/// * [programId]
/// * [ruleVersionId]
/// * [decision]
/// * [evidenceSet] - Evidence outcome ids
/// * [reason]
/// * [decidedBy]
/// * [supersedes]
/// * [createdAt]
@BuiltValue()
abstract class TvetCompetencyAwardDecisionView
    implements
        Built<
          TvetCompetencyAwardDecisionView,
          TvetCompetencyAwardDecisionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'program_id')
  String get programId;

  @BuiltValueField(wireName: r'rule_version_id')
  String get ruleVersionId;

  @BuiltValueField(wireName: r'decision')
  TvetCompetencyAwardDecisionViewDecisionEnum get decision;
  // enum decisionEnum {  award,  refuse,  withdraw,  correct,  };

  /// Evidence outcome ids
  @BuiltValueField(wireName: r'evidence_set')
  BuiltList<String> get evidenceSet;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'decided_by')
  String get decidedBy;

  @BuiltValueField(wireName: r'supersedes')
  String? get supersedes;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TvetCompetencyAwardDecisionView._();

  factory TvetCompetencyAwardDecisionView([
    void updates(TvetCompetencyAwardDecisionViewBuilder b),
  ]) = _$TvetCompetencyAwardDecisionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyAwardDecisionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyAwardDecisionView> get serializer =>
      _$TvetCompetencyAwardDecisionViewSerializer();
}

class _$TvetCompetencyAwardDecisionViewSerializer
    implements PrimitiveSerializer<TvetCompetencyAwardDecisionView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyAwardDecisionView,
    _$TvetCompetencyAwardDecisionView,
  ];

  @override
  final String wireName = r'TvetCompetencyAwardDecisionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyAwardDecisionView object, {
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
    yield r'program_id';
    yield serializers.serialize(
      object.programId,
      specifiedType: const FullType(String),
    );
    yield r'rule_version_id';
    yield serializers.serialize(
      object.ruleVersionId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(
        TvetCompetencyAwardDecisionViewDecisionEnum,
      ),
    );
    yield r'evidence_set';
    yield serializers.serialize(
      object.evidenceSet,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'decided_by';
    yield serializers.serialize(
      object.decidedBy,
      specifiedType: const FullType(String),
    );
    yield r'supersedes';
    yield object.supersedes == null
        ? null
        : serializers.serialize(
            object.supersedes,
            specifiedType: const FullType.nullable(String),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyAwardDecisionView object, {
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
    required TvetCompetencyAwardDecisionViewBuilder result,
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
        case r'program_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.programId = valueDes;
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
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetCompetencyAwardDecisionViewDecisionEnum,
                    ),
                  )
                  as TvetCompetencyAwardDecisionViewDecisionEnum;
          result.decision = valueDes;
          break;
        case r'evidence_set':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.evidenceSet.replace(valueDes);
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'decided_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decidedBy = valueDes;
          break;
        case r'supersedes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedes = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyAwardDecisionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyAwardDecisionViewBuilder();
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

class TvetCompetencyAwardDecisionViewDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'award')
  static const TvetCompetencyAwardDecisionViewDecisionEnum award =
      _$tvetCompetencyAwardDecisionViewDecisionEnum_award;
  @BuiltValueEnumConst(wireName: r'refuse')
  static const TvetCompetencyAwardDecisionViewDecisionEnum refuse =
      _$tvetCompetencyAwardDecisionViewDecisionEnum_refuse;
  @BuiltValueEnumConst(wireName: r'withdraw')
  static const TvetCompetencyAwardDecisionViewDecisionEnum withdraw =
      _$tvetCompetencyAwardDecisionViewDecisionEnum_withdraw;
  @BuiltValueEnumConst(wireName: r'correct')
  static const TvetCompetencyAwardDecisionViewDecisionEnum correct =
      _$tvetCompetencyAwardDecisionViewDecisionEnum_correct;

  static Serializer<TvetCompetencyAwardDecisionViewDecisionEnum>
  get serializer => _$tvetCompetencyAwardDecisionViewDecisionEnumSerializer;

  const TvetCompetencyAwardDecisionViewDecisionEnum._(String name)
    : super(name);

  static BuiltSet<TvetCompetencyAwardDecisionViewDecisionEnum> get values =>
      _$tvetCompetencyAwardDecisionViewDecisionEnumValues;
  static TvetCompetencyAwardDecisionViewDecisionEnum valueOf(String name) =>
      _$tvetCompetencyAwardDecisionViewDecisionEnumValueOf(name);
}
