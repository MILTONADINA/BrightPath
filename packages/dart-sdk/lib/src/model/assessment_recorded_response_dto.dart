//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/assessment_evidence_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_recorded_response_dto.g.dart';

/// AssessmentRecordedResponseDto
///
/// Properties:
/// * [assessmentId]
/// * [version]
/// * [criteriaVersion]
/// * [sourceVersions]
/// * [effects] - Always null for pay, promotion, discipline and termination
/// * [replayed]
@BuiltValue()
abstract class AssessmentRecordedResponseDto
    implements
        Built<
          AssessmentRecordedResponseDto,
          AssessmentRecordedResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'criteria_version')
  num? get criteriaVersion;

  @BuiltValueField(wireName: r'source_versions')
  BuiltList<AssessmentEvidenceDto>? get sourceVersions;

  /// Always null for pay, promotion, discipline and termination
  @BuiltValueField(wireName: r'effects')
  BuiltMap<String, JsonObject?>? get effects;

  @BuiltValueField(wireName: r'replayed')
  bool? get replayed;

  AssessmentRecordedResponseDto._();

  factory AssessmentRecordedResponseDto([
    void updates(AssessmentRecordedResponseDtoBuilder b),
  ]) = _$AssessmentRecordedResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentRecordedResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentRecordedResponseDto> get serializer =>
      _$AssessmentRecordedResponseDtoSerializer();
}

class _$AssessmentRecordedResponseDtoSerializer
    implements PrimitiveSerializer<AssessmentRecordedResponseDto> {
  @override
  final Iterable<Type> types = const [
    AssessmentRecordedResponseDto,
    _$AssessmentRecordedResponseDto,
  ];

  @override
  final String wireName = r'AssessmentRecordedResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentRecordedResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assessment_id';
    yield serializers.serialize(
      object.assessmentId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    if (object.criteriaVersion != null) {
      yield r'criteria_version';
      yield serializers.serialize(
        object.criteriaVersion,
        specifiedType: const FullType(num),
      );
    }
    if (object.sourceVersions != null) {
      yield r'source_versions';
      yield serializers.serialize(
        object.sourceVersions,
        specifiedType: const FullType(BuiltList, [
          FullType(AssessmentEvidenceDto),
        ]),
      );
    }
    if (object.effects != null) {
      yield r'effects';
      yield serializers.serialize(
        object.effects,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
    if (object.replayed != null) {
      yield r'replayed';
      yield serializers.serialize(
        object.replayed,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentRecordedResponseDto object, {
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
    required AssessmentRecordedResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assessment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.assessmentId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'criteria_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.criteriaVersion = valueDes;
          break;
        case r'source_versions':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(AssessmentEvidenceDto),
            ]),
          ) as BuiltList<AssessmentEvidenceDto>;
          result.sourceVersions.replace(valueDes);
          break;
        case r'effects':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          ) as BuiltMap<String, JsonObject?>;
          result.effects.replace(valueDes);
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssessmentRecordedResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentRecordedResponseDtoBuilder();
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
