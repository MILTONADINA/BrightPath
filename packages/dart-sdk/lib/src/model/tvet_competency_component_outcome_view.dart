//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_component_outcome_view.g.dart';

/// TvetCompetencyComponentOutcomeView
///
/// Properties:
/// * [id]
/// * [attemptId]
/// * [componentKey]
/// * [value]
/// * [assessorStaffId]
/// * [evidenceForm]
/// * [evidenceRefs]
/// * [accommodationId]
/// * [ruleVersionId]
/// * [unitVersionId]
/// * [recordedAt]
@BuiltValue()
abstract class TvetCompetencyComponentOutcomeView
    implements
        Built<
          TvetCompetencyComponentOutcomeView,
          TvetCompetencyComponentOutcomeViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'attempt_id')
  String get attemptId;

  @BuiltValueField(wireName: r'component_key')
  String get componentKey;

  @BuiltValueField(wireName: r'value')
  String get value;

  @BuiltValueField(wireName: r'assessor_staff_id')
  String get assessorStaffId;

  @BuiltValueField(wireName: r'evidence_form')
  String get evidenceForm;

  @BuiltValueField(wireName: r'evidence_refs')
  BuiltList<String> get evidenceRefs;

  @BuiltValueField(wireName: r'accommodation_id')
  String? get accommodationId;

  @BuiltValueField(wireName: r'rule_version_id')
  String get ruleVersionId;

  @BuiltValueField(wireName: r'unit_version_id')
  String get unitVersionId;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  TvetCompetencyComponentOutcomeView._();

  factory TvetCompetencyComponentOutcomeView([
    void updates(TvetCompetencyComponentOutcomeViewBuilder b),
  ]) = _$TvetCompetencyComponentOutcomeView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyComponentOutcomeViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyComponentOutcomeView> get serializer =>
      _$TvetCompetencyComponentOutcomeViewSerializer();
}

class _$TvetCompetencyComponentOutcomeViewSerializer
    implements PrimitiveSerializer<TvetCompetencyComponentOutcomeView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyComponentOutcomeView,
    _$TvetCompetencyComponentOutcomeView,
  ];

  @override
  final String wireName = r'TvetCompetencyComponentOutcomeView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyComponentOutcomeView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'attempt_id';
    yield serializers.serialize(
      object.attemptId,
      specifiedType: const FullType(String),
    );
    yield r'component_key';
    yield serializers.serialize(
      object.componentKey,
      specifiedType: const FullType(String),
    );
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(String),
    );
    yield r'assessor_staff_id';
    yield serializers.serialize(
      object.assessorStaffId,
      specifiedType: const FullType(String),
    );
    yield r'evidence_form';
    yield serializers.serialize(
      object.evidenceForm,
      specifiedType: const FullType(String),
    );
    yield r'evidence_refs';
    yield serializers.serialize(
      object.evidenceRefs,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'accommodation_id';
    yield object.accommodationId == null
        ? null
        : serializers.serialize(
            object.accommodationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'rule_version_id';
    yield serializers.serialize(
      object.ruleVersionId,
      specifiedType: const FullType(String),
    );
    yield r'unit_version_id';
    yield serializers.serialize(
      object.unitVersionId,
      specifiedType: const FullType(String),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyComponentOutcomeView object, {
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
    required TvetCompetencyComponentOutcomeViewBuilder result,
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
        case r'attempt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.attemptId = valueDes;
          break;
        case r'component_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.componentKey = valueDes;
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
        case r'assessor_staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessorStaffId = valueDes;
          break;
        case r'evidence_form':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceForm = valueDes;
          break;
        case r'evidence_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.evidenceRefs.replace(valueDes);
          break;
        case r'accommodation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.accommodationId = valueDes;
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
        case r'unit_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitVersionId = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyComponentOutcomeView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyComponentOutcomeViewBuilder();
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
