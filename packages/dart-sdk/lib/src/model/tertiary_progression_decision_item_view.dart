//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_progression_evidence_summary_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_progression_decision_item_view.g.dart';

/// TertiaryProgressionDecisionItemView
///
/// Properties:
/// * [id]
/// * [learnerRef]
/// * [kind]
/// * [outcomeCode]
/// * [ruleVersionId]
/// * [ruleVersionNo] - Version number of the approved standing rule decided under
/// * [calculationVersion]
/// * [evidenceSummary]
/// * [supportStart] - School-local date
/// * [supportEnd] - School-local date
/// * [noticeRef]
/// * [appealUntil]
/// * [appealState]
/// * [versionNo]
/// * [supersedesId]
/// * [supersededById]
/// * [status]
/// * [decidedAt]
@BuiltValue()
abstract class TertiaryProgressionDecisionItemView
    implements
        Built<
          TertiaryProgressionDecisionItemView,
          TertiaryProgressionDecisionItemViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'learner_ref')
  String get learnerRef;

  @BuiltValueField(wireName: r'kind')
  TertiaryProgressionDecisionItemViewKindEnum get kind;
  // enum kindEnum {  STANDING,  PROBATION,  DISCONTINUATION,  };

  @BuiltValueField(wireName: r'outcome_code')
  String get outcomeCode;

  @BuiltValueField(wireName: r'rule_version_id')
  String get ruleVersionId;

  /// Version number of the approved standing rule decided under
  @BuiltValueField(wireName: r'rule_version_no')
  num? get ruleVersionNo;

  @BuiltValueField(wireName: r'calculation_version')
  String get calculationVersion;

  @BuiltValueField(wireName: r'evidence_summary')
  TertiaryProgressionEvidenceSummaryView get evidenceSummary;

  /// School-local date
  @BuiltValueField(wireName: r'support_start')
  String? get supportStart;

  /// School-local date
  @BuiltValueField(wireName: r'support_end')
  String? get supportEnd;

  @BuiltValueField(wireName: r'notice_ref')
  String get noticeRef;

  @BuiltValueField(wireName: r'appeal_until')
  DateTime get appealUntil;

  @BuiltValueField(wireName: r'appeal_state')
  TertiaryProgressionDecisionItemViewAppealStateEnum get appealState;
  // enum appealStateEnum {  WINDOW_OPEN,  WINDOW_CLOSED,  };

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'superseded_by_id')
  String? get supersededById;

  @BuiltValueField(wireName: r'status')
  TertiaryProgressionDecisionItemViewStatusEnum get status;
  // enum statusEnum {  CURRENT,  SUPERSEDED,  };

  @BuiltValueField(wireName: r'decided_at')
  DateTime get decidedAt;

  TertiaryProgressionDecisionItemView._();

  factory TertiaryProgressionDecisionItemView([
    void updates(TertiaryProgressionDecisionItemViewBuilder b),
  ]) = _$TertiaryProgressionDecisionItemView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryProgressionDecisionItemViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryProgressionDecisionItemView> get serializer =>
      _$TertiaryProgressionDecisionItemViewSerializer();
}

class _$TertiaryProgressionDecisionItemViewSerializer
    implements PrimitiveSerializer<TertiaryProgressionDecisionItemView> {
  @override
  final Iterable<Type> types = const [
    TertiaryProgressionDecisionItemView,
    _$TertiaryProgressionDecisionItemView,
  ];

  @override
  final String wireName = r'TertiaryProgressionDecisionItemView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryProgressionDecisionItemView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'learner_ref';
    yield serializers.serialize(
      object.learnerRef,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        TertiaryProgressionDecisionItemViewKindEnum,
      ),
    );
    yield r'outcome_code';
    yield serializers.serialize(
      object.outcomeCode,
      specifiedType: const FullType(String),
    );
    yield r'rule_version_id';
    yield serializers.serialize(
      object.ruleVersionId,
      specifiedType: const FullType(String),
    );
    yield r'rule_version_no';
    yield object.ruleVersionNo == null
        ? null
        : serializers.serialize(
            object.ruleVersionNo,
            specifiedType: const FullType.nullable(num),
          );
    yield r'calculation_version';
    yield serializers.serialize(
      object.calculationVersion,
      specifiedType: const FullType(String),
    );
    yield r'evidence_summary';
    yield serializers.serialize(
      object.evidenceSummary,
      specifiedType: const FullType(TertiaryProgressionEvidenceSummaryView),
    );
    yield r'support_start';
    yield object.supportStart == null
        ? null
        : serializers.serialize(
            object.supportStart,
            specifiedType: const FullType.nullable(String),
          );
    yield r'support_end';
    yield object.supportEnd == null
        ? null
        : serializers.serialize(
            object.supportEnd,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notice_ref';
    yield serializers.serialize(
      object.noticeRef,
      specifiedType: const FullType(String),
    );
    yield r'appeal_until';
    yield serializers.serialize(
      object.appealUntil,
      specifiedType: const FullType(DateTime),
    );
    yield r'appeal_state';
    yield serializers.serialize(
      object.appealState,
      specifiedType: const FullType(
        TertiaryProgressionDecisionItemViewAppealStateEnum,
      ),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'superseded_by_id';
    yield object.supersededById == null
        ? null
        : serializers.serialize(
            object.supersededById,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        TertiaryProgressionDecisionItemViewStatusEnum,
      ),
    );
    yield r'decided_at';
    yield serializers.serialize(
      object.decidedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryProgressionDecisionItemView object, {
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
    required TertiaryProgressionDecisionItemViewBuilder result,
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
        case r'learner_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerRef = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryProgressionDecisionItemViewKindEnum,
                    ),
                  )
                  as TertiaryProgressionDecisionItemViewKindEnum;
          result.kind = valueDes;
          break;
        case r'outcome_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcomeCode = valueDes;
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
        case r'rule_version_no':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.ruleVersionNo = valueDes;
          break;
        case r'calculation_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.calculationVersion = valueDes;
          break;
        case r'evidence_summary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryProgressionEvidenceSummaryView,
                    ),
                  )
                  as TertiaryProgressionEvidenceSummaryView;
          result.evidenceSummary.replace(valueDes);
          break;
        case r'support_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supportStart = valueDes;
          break;
        case r'support_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supportEnd = valueDes;
          break;
        case r'notice_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.noticeRef = valueDes;
          break;
        case r'appeal_until':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.appealUntil = valueDes;
          break;
        case r'appeal_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryProgressionDecisionItemViewAppealStateEnum,
                    ),
                  )
                  as TertiaryProgressionDecisionItemViewAppealStateEnum;
          result.appealState = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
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
        case r'superseded_by_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersededById = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryProgressionDecisionItemViewStatusEnum,
                    ),
                  )
                  as TertiaryProgressionDecisionItemViewStatusEnum;
          result.status = valueDes;
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.decidedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryProgressionDecisionItemView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryProgressionDecisionItemViewBuilder();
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

class TertiaryProgressionDecisionItemViewKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'STANDING')
  static const TertiaryProgressionDecisionItemViewKindEnum STANDING =
      _$tertiaryProgressionDecisionItemViewKindEnum_STANDING;
  @BuiltValueEnumConst(wireName: r'PROBATION')
  static const TertiaryProgressionDecisionItemViewKindEnum PROBATION =
      _$tertiaryProgressionDecisionItemViewKindEnum_PROBATION;
  @BuiltValueEnumConst(wireName: r'DISCONTINUATION')
  static const TertiaryProgressionDecisionItemViewKindEnum DISCONTINUATION =
      _$tertiaryProgressionDecisionItemViewKindEnum_DISCONTINUATION;

  static Serializer<TertiaryProgressionDecisionItemViewKindEnum>
  get serializer => _$tertiaryProgressionDecisionItemViewKindEnumSerializer;

  const TertiaryProgressionDecisionItemViewKindEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryProgressionDecisionItemViewKindEnum> get values =>
      _$tertiaryProgressionDecisionItemViewKindEnumValues;
  static TertiaryProgressionDecisionItemViewKindEnum valueOf(String name) =>
      _$tertiaryProgressionDecisionItemViewKindEnumValueOf(name);
}

class TertiaryProgressionDecisionItemViewAppealStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'WINDOW_OPEN')
  static const TertiaryProgressionDecisionItemViewAppealStateEnum WINDOW_OPEN =
      _$tertiaryProgressionDecisionItemViewAppealStateEnum_WINDOW_OPEN;
  @BuiltValueEnumConst(wireName: r'WINDOW_CLOSED')
  static const TertiaryProgressionDecisionItemViewAppealStateEnum
  WINDOW_CLOSED =
      _$tertiaryProgressionDecisionItemViewAppealStateEnum_WINDOW_CLOSED;

  static Serializer<TertiaryProgressionDecisionItemViewAppealStateEnum>
  get serializer =>
      _$tertiaryProgressionDecisionItemViewAppealStateEnumSerializer;

  const TertiaryProgressionDecisionItemViewAppealStateEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryProgressionDecisionItemViewAppealStateEnum>
  get values => _$tertiaryProgressionDecisionItemViewAppealStateEnumValues;
  static TertiaryProgressionDecisionItemViewAppealStateEnum valueOf(
    String name,
  ) => _$tertiaryProgressionDecisionItemViewAppealStateEnumValueOf(name);
}

class TertiaryProgressionDecisionItemViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CURRENT')
  static const TertiaryProgressionDecisionItemViewStatusEnum CURRENT =
      _$tertiaryProgressionDecisionItemViewStatusEnum_CURRENT;
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const TertiaryProgressionDecisionItemViewStatusEnum SUPERSEDED =
      _$tertiaryProgressionDecisionItemViewStatusEnum_SUPERSEDED;

  static Serializer<TertiaryProgressionDecisionItemViewStatusEnum>
  get serializer => _$tertiaryProgressionDecisionItemViewStatusEnumSerializer;

  const TertiaryProgressionDecisionItemViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryProgressionDecisionItemViewStatusEnum> get values =>
      _$tertiaryProgressionDecisionItemViewStatusEnumValues;
  static TertiaryProgressionDecisionItemViewStatusEnum valueOf(String name) =>
      _$tertiaryProgressionDecisionItemViewStatusEnumValueOf(name);
}
