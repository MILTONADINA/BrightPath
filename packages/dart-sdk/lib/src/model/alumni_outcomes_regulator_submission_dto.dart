//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_regulator_submission_dto.g.dart';

/// AlumniOutcomesRegulatorSubmissionDto
///
/// Properties:
/// * [organizationId]
/// * [intentId] - One intent per submission
/// * [regulator] - Target regulator code
/// * [schemaRegulator] - Regulator the dataset was formatted for
/// * [schemaVersion]
/// * [authorityRef] - Exact submission authority reference
/// * [cohortId] - Frozen REGULATORY cohort
/// * [datasetFields]
/// * [categoryMapping] - Category mapping; mapping NONRESPONSE to any outcome is rejected
@BuiltValue()
abstract class AlumniOutcomesRegulatorSubmissionDto
    implements
        Built<
          AlumniOutcomesRegulatorSubmissionDto,
          AlumniOutcomesRegulatorSubmissionDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// One intent per submission
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Target regulator code
  @BuiltValueField(wireName: r'regulator')
  String get regulator;

  /// Regulator the dataset was formatted for
  @BuiltValueField(wireName: r'schema_regulator')
  String get schemaRegulator;

  @BuiltValueField(wireName: r'schema_version')
  String get schemaVersion;

  /// Exact submission authority reference
  @BuiltValueField(wireName: r'authority_ref')
  String get authorityRef;

  /// Frozen REGULATORY cohort
  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'dataset_fields')
  BuiltList<String> get datasetFields;

  /// Category mapping; mapping NONRESPONSE to any outcome is rejected
  @BuiltValueField(wireName: r'category_mapping')
  BuiltMap<String, String>? get categoryMapping;

  AlumniOutcomesRegulatorSubmissionDto._();

  factory AlumniOutcomesRegulatorSubmissionDto([
    void updates(AlumniOutcomesRegulatorSubmissionDtoBuilder b),
  ]) = _$AlumniOutcomesRegulatorSubmissionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesRegulatorSubmissionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesRegulatorSubmissionDto> get serializer =>
      _$AlumniOutcomesRegulatorSubmissionDtoSerializer();
}

class _$AlumniOutcomesRegulatorSubmissionDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesRegulatorSubmissionDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesRegulatorSubmissionDto,
    _$AlumniOutcomesRegulatorSubmissionDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesRegulatorSubmissionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesRegulatorSubmissionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'regulator';
    yield serializers.serialize(
      object.regulator,
      specifiedType: const FullType(String),
    );
    yield r'schema_regulator';
    yield serializers.serialize(
      object.schemaRegulator,
      specifiedType: const FullType(String),
    );
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(String),
    );
    yield r'authority_ref';
    yield serializers.serialize(
      object.authorityRef,
      specifiedType: const FullType(String),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'dataset_fields';
    yield serializers.serialize(
      object.datasetFields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.categoryMapping != null) {
      yield r'category_mapping';
      yield serializers.serialize(
        object.categoryMapping,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType(String),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesRegulatorSubmissionDto object, {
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
    required AlumniOutcomesRegulatorSubmissionDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'regulator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.regulator = valueDes;
          break;
        case r'schema_regulator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schemaRegulator = valueDes;
          break;
        case r'schema_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schemaVersion = valueDes;
          break;
        case r'authority_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorityRef = valueDes;
          break;
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'dataset_fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.datasetFields.replace(valueDes);
          break;
        case r'category_mapping':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(String),
                    ]),
                  )
                  as BuiltMap<String, String>;
          result.categoryMapping.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesRegulatorSubmissionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesRegulatorSubmissionDtoBuilder();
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
