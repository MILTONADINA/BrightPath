//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tvet_competency_duration_view.dart';
import 'package:brightpath_api/src/model/tvet_competency_required_evidence_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_competency_unit_provenance_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_unit_version_view.g.dart';

/// TvetCompetencyUnitVersionView
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [unitKey]
/// * [versionNo]
/// * [state]
/// * [learningOutcomes]
/// * [requiredEvidence]
/// * [components]
/// * [hours]
/// * [provenance]
/// * [ruleVersionId]
/// * [baseVersion]
/// * [supersedes]
/// * [createdAt]
@BuiltValue()
abstract class TvetCompetencyUnitVersionView
    implements
        Built<
          TvetCompetencyUnitVersionView,
          TvetCompetencyUnitVersionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'unit_key')
  String get unitKey;

  @BuiltValueField(wireName: r'version_no')
  int get versionNo;

  @BuiltValueField(wireName: r'state')
  TvetCompetencyUnitVersionViewStateEnum get state;
  // enum stateEnum {  draft,  superseded,  };

  @BuiltValueField(wireName: r'learning_outcomes')
  BuiltList<String> get learningOutcomes;

  @BuiltValueField(wireName: r'required_evidence')
  BuiltList<TvetCompetencyRequiredEvidenceView> get requiredEvidence;

  @BuiltValueField(wireName: r'components')
  BuiltList<String> get components;

  @BuiltValueField(wireName: r'hours')
  BuiltList<TvetCompetencyDurationView>? get hours;

  @BuiltValueField(wireName: r'provenance')
  TvetCompetencyUnitProvenanceView get provenance;

  @BuiltValueField(wireName: r'rule_version_id')
  String get ruleVersionId;

  @BuiltValueField(wireName: r'base_version')
  int? get baseVersion;

  @BuiltValueField(wireName: r'supersedes')
  String? get supersedes;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TvetCompetencyUnitVersionView._();

  factory TvetCompetencyUnitVersionView([
    void updates(TvetCompetencyUnitVersionViewBuilder b),
  ]) = _$TvetCompetencyUnitVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyUnitVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyUnitVersionView> get serializer =>
      _$TvetCompetencyUnitVersionViewSerializer();
}

class _$TvetCompetencyUnitVersionViewSerializer
    implements PrimitiveSerializer<TvetCompetencyUnitVersionView> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyUnitVersionView,
    _$TvetCompetencyUnitVersionView,
  ];

  @override
  final String wireName = r'TvetCompetencyUnitVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyUnitVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'unit_key';
    yield serializers.serialize(
      object.unitKey,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TvetCompetencyUnitVersionViewStateEnum),
    );
    yield r'learning_outcomes';
    yield serializers.serialize(
      object.learningOutcomes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'required_evidence';
    yield serializers.serialize(
      object.requiredEvidence,
      specifiedType: const FullType(BuiltList, [
        FullType(TvetCompetencyRequiredEvidenceView),
      ]),
    );
    yield r'components';
    yield serializers.serialize(
      object.components,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'hours';
    yield object.hours == null
        ? null
        : serializers.serialize(
            object.hours,
            specifiedType: const FullType.nullable(BuiltList, [
              FullType(TvetCompetencyDurationView),
            ]),
          );
    yield r'provenance';
    yield serializers.serialize(
      object.provenance,
      specifiedType: const FullType(TvetCompetencyUnitProvenanceView),
    );
    yield r'rule_version_id';
    yield serializers.serialize(
      object.ruleVersionId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield object.baseVersion == null
        ? null
        : serializers.serialize(
            object.baseVersion,
            specifiedType: const FullType.nullable(int),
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
    TvetCompetencyUnitVersionView object, {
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
    required TvetCompetencyUnitVersionViewBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'unit_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.unitKey = valueDes;
          break;
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetCompetencyUnitVersionViewStateEnum,
                    ),
                  )
                  as TvetCompetencyUnitVersionViewStateEnum;
          result.state = valueDes;
          break;
        case r'learning_outcomes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.learningOutcomes.replace(valueDes);
          break;
        case r'required_evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TvetCompetencyRequiredEvidenceView),
                    ]),
                  )
                  as BuiltList<TvetCompetencyRequiredEvidenceView>;
          result.requiredEvidence.replace(valueDes);
          break;
        case r'components':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.components.replace(valueDes);
          break;
        case r'hours':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltList, [
                      FullType(TvetCompetencyDurationView),
                    ]),
                  )
                  as BuiltList<TvetCompetencyDurationView>?;
          if (valueDes == null) continue;
          result.hours.replace(valueDes);
          break;
        case r'provenance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetCompetencyUnitProvenanceView,
                    ),
                  )
                  as TvetCompetencyUnitProvenanceView;
          result.provenance.replace(valueDes);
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.baseVersion = valueDes;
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
  TvetCompetencyUnitVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyUnitVersionViewBuilder();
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

class TvetCompetencyUnitVersionViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const TvetCompetencyUnitVersionViewStateEnum draft =
      _$tvetCompetencyUnitVersionViewStateEnum_draft;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const TvetCompetencyUnitVersionViewStateEnum superseded =
      _$tvetCompetencyUnitVersionViewStateEnum_superseded;

  static Serializer<TvetCompetencyUnitVersionViewStateEnum> get serializer =>
      _$tvetCompetencyUnitVersionViewStateEnumSerializer;

  const TvetCompetencyUnitVersionViewStateEnum._(String name) : super(name);

  static BuiltSet<TvetCompetencyUnitVersionViewStateEnum> get values =>
      _$tvetCompetencyUnitVersionViewStateEnumValues;
  static TvetCompetencyUnitVersionViewStateEnum valueOf(String name) =>
      _$tvetCompetencyUnitVersionViewStateEnumValueOf(name);
}
