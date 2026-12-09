//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_competency_hours_dto.dart';
import 'package:brightpath_api/src/model/tvet_competency_evidence_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:brightpath_api/src/model/tvet_competency_provenance_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_competency_create_unit_version_dto.g.dart';

/// TvetCompetencyCreateUnitVersionDto
///
/// Properties:
/// * [organizationId]
/// * [ruleVersionId]
/// * [intentId]
/// * [learningOutcomes]
/// * [components]
/// * [requiredEvidence]
/// * [hours] - Omit when no duration rule exists; nothing is defaulted
/// * [provenance] - Required; a missing provenance is refused
/// * [baseVersion] - Latest version number, or null for the first version
@BuiltValue()
abstract class TvetCompetencyCreateUnitVersionDto
    implements
        Built<
          TvetCompetencyCreateUnitVersionDto,
          TvetCompetencyCreateUnitVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'rule_version_id')
  String get ruleVersionId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'learning_outcomes')
  BuiltList<String> get learningOutcomes;

  @BuiltValueField(wireName: r'components')
  BuiltList<String> get components;

  @BuiltValueField(wireName: r'required_evidence')
  BuiltList<TvetCompetencyEvidenceDto> get requiredEvidence;

  /// Omit when no duration rule exists; nothing is defaulted
  @BuiltValueField(wireName: r'hours')
  BuiltList<TvetCompetencyHoursDto>? get hours;

  /// Required; a missing provenance is refused
  @BuiltValueField(wireName: r'provenance')
  TvetCompetencyProvenanceDto? get provenance;

  /// Latest version number, or null for the first version
  @BuiltValueField(wireName: r'base_version')
  JsonObject? get baseVersion;

  TvetCompetencyCreateUnitVersionDto._();

  factory TvetCompetencyCreateUnitVersionDto([
    void updates(TvetCompetencyCreateUnitVersionDtoBuilder b),
  ]) = _$TvetCompetencyCreateUnitVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetCompetencyCreateUnitVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetCompetencyCreateUnitVersionDto> get serializer =>
      _$TvetCompetencyCreateUnitVersionDtoSerializer();
}

class _$TvetCompetencyCreateUnitVersionDtoSerializer
    implements PrimitiveSerializer<TvetCompetencyCreateUnitVersionDto> {
  @override
  final Iterable<Type> types = const [
    TvetCompetencyCreateUnitVersionDto,
    _$TvetCompetencyCreateUnitVersionDto,
  ];

  @override
  final String wireName = r'TvetCompetencyCreateUnitVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetCompetencyCreateUnitVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'rule_version_id';
    yield serializers.serialize(
      object.ruleVersionId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'learning_outcomes';
    yield serializers.serialize(
      object.learningOutcomes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'components';
    yield serializers.serialize(
      object.components,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'required_evidence';
    yield serializers.serialize(
      object.requiredEvidence,
      specifiedType: const FullType(BuiltList, [
        FullType(TvetCompetencyEvidenceDto),
      ]),
    );
    if (object.hours != null) {
      yield r'hours';
      yield serializers.serialize(
        object.hours,
        specifiedType: const FullType.nullable(BuiltList, [
          FullType(TvetCompetencyHoursDto),
        ]),
      );
    }
    if (object.provenance != null) {
      yield r'provenance';
      yield serializers.serialize(
        object.provenance,
        specifiedType: const FullType(TvetCompetencyProvenanceDto),
      );
    }
    if (object.baseVersion != null) {
      yield r'base_version';
      yield serializers.serialize(
        object.baseVersion,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetCompetencyCreateUnitVersionDto object, {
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
    required TvetCompetencyCreateUnitVersionDtoBuilder result,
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
        case r'rule_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ruleVersionId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        case r'required_evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TvetCompetencyEvidenceDto),
                    ]),
                  )
                  as BuiltList<TvetCompetencyEvidenceDto>;
          result.requiredEvidence.replace(valueDes);
          break;
        case r'hours':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltList, [
                      FullType(TvetCompetencyHoursDto),
                    ]),
                  )
                  as BuiltList<TvetCompetencyHoursDto>?;
          if (valueDes == null) continue;
          result.hours.replace(valueDes);
          break;
        case r'provenance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(TvetCompetencyProvenanceDto),
                  )
                  as TvetCompetencyProvenanceDto;
          result.provenance.replace(valueDes);
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.baseVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetCompetencyCreateUnitVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetCompetencyCreateUnitVersionDtoBuilder();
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
