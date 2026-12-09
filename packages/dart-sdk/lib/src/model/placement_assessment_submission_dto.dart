//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/placement_assessment_outcome_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_assessment_submission_dto.g.dart';

/// PlacementAssessmentSubmissionDto
///
/// Properties:
/// * [intentId]
/// * [schemaVersion] - The schema version the assessor read; a stale value is refused with WORKFLOW.VERSION.STALE
/// * [role] - The assessor role this submission is made in; it must be a role the schema requires
/// * [outcomes] - One outcome for every component the schema requires this role to record
@BuiltValue()
abstract class PlacementAssessmentSubmissionDto
    implements
        Built<
          PlacementAssessmentSubmissionDto,
          PlacementAssessmentSubmissionDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The schema version the assessor read; a stale value is refused with WORKFLOW.VERSION.STALE
  @BuiltValueField(wireName: r'schema_version')
  num get schemaVersion;

  /// The assessor role this submission is made in; it must be a role the schema requires
  @BuiltValueField(wireName: r'role')
  String get role;

  /// One outcome for every component the schema requires this role to record
  @BuiltValueField(wireName: r'outcomes')
  BuiltList<PlacementAssessmentOutcomeDto> get outcomes;

  PlacementAssessmentSubmissionDto._();

  factory PlacementAssessmentSubmissionDto([
    void updates(PlacementAssessmentSubmissionDtoBuilder b),
  ]) = _$PlacementAssessmentSubmissionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementAssessmentSubmissionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementAssessmentSubmissionDto> get serializer =>
      _$PlacementAssessmentSubmissionDtoSerializer();
}

class _$PlacementAssessmentSubmissionDtoSerializer
    implements PrimitiveSerializer<PlacementAssessmentSubmissionDto> {
  @override
  final Iterable<Type> types = const [
    PlacementAssessmentSubmissionDto,
    _$PlacementAssessmentSubmissionDto,
  ];

  @override
  final String wireName = r'PlacementAssessmentSubmissionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementAssessmentSubmissionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'schema_version';
    yield serializers.serialize(
      object.schemaVersion,
      specifiedType: const FullType(num),
    );
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(String),
    );
    yield r'outcomes';
    yield serializers.serialize(
      object.outcomes,
      specifiedType: const FullType(BuiltList, [
        FullType(PlacementAssessmentOutcomeDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementAssessmentSubmissionDto object, {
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
    required PlacementAssessmentSubmissionDtoBuilder result,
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
        case r'schema_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.schemaVersion = valueDes;
          break;
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.role = valueDes;
          break;
        case r'outcomes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PlacementAssessmentOutcomeDto),
                    ]),
                  )
                  as BuiltList<PlacementAssessmentOutcomeDto>;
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
  PlacementAssessmentSubmissionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementAssessmentSubmissionDtoBuilder();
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
