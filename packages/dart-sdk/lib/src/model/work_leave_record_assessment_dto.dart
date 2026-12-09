//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/work_leave_rating_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/work_leave_source_ref_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_record_assessment_dto.g.dart';

/// WorkLeaveRecordAssessmentDto
///
/// Properties:
/// * [intentId]
/// * [staffId]
/// * [purpose]
/// * [criteriaVersionId]
/// * [sourceRefs]
/// * [ratings]
/// * [reasons]
/// * [assessmentId] - Existing assessment to correct
/// * [expectedVersion] - Current version when correcting
@BuiltValue()
abstract class WorkLeaveRecordAssessmentDto
    implements
        Built<
          WorkLeaveRecordAssessmentDto,
          WorkLeaveRecordAssessmentDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'criteria_version_id')
  String get criteriaVersionId;

  @BuiltValueField(wireName: r'source_refs')
  BuiltList<WorkLeaveSourceRefDto> get sourceRefs;

  @BuiltValueField(wireName: r'ratings')
  BuiltList<WorkLeaveRatingDto> get ratings;

  @BuiltValueField(wireName: r'reasons')
  String get reasons;

  /// Existing assessment to correct
  @BuiltValueField(wireName: r'assessment_id')
  String? get assessmentId;

  /// Current version when correcting
  @BuiltValueField(wireName: r'expected_version')
  num? get expectedVersion;

  WorkLeaveRecordAssessmentDto._();

  factory WorkLeaveRecordAssessmentDto([
    void updates(WorkLeaveRecordAssessmentDtoBuilder b),
  ]) = _$WorkLeaveRecordAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveRecordAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveRecordAssessmentDto> get serializer =>
      _$WorkLeaveRecordAssessmentDtoSerializer();
}

class _$WorkLeaveRecordAssessmentDtoSerializer
    implements PrimitiveSerializer<WorkLeaveRecordAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveRecordAssessmentDto,
    _$WorkLeaveRecordAssessmentDto,
  ];

  @override
  final String wireName = r'WorkLeaveRecordAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveRecordAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'criteria_version_id';
    yield serializers.serialize(
      object.criteriaVersionId,
      specifiedType: const FullType(String),
    );
    yield r'source_refs';
    yield serializers.serialize(
      object.sourceRefs,
      specifiedType: const FullType(BuiltList, [
        FullType(WorkLeaveSourceRefDto),
      ]),
    );
    yield r'ratings';
    yield serializers.serialize(
      object.ratings,
      specifiedType: const FullType(BuiltList, [FullType(WorkLeaveRatingDto)]),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(String),
    );
    if (object.assessmentId != null) {
      yield r'assessment_id';
      yield serializers.serialize(
        object.assessmentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.expectedVersion != null) {
      yield r'expected_version';
      yield serializers.serialize(
        object.expectedVersion,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveRecordAssessmentDto object, {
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
    required WorkLeaveRecordAssessmentDtoBuilder result,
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
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'criteria_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.criteriaVersionId = valueDes;
          break;
        case r'source_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(WorkLeaveSourceRefDto),
                    ]),
                  )
                  as BuiltList<WorkLeaveSourceRefDto>;
          result.sourceRefs.replace(valueDes);
          break;
        case r'ratings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(WorkLeaveRatingDto),
                    ]),
                  )
                  as BuiltList<WorkLeaveRatingDto>;
          result.ratings.replace(valueDes);
          break;
        case r'reasons':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasons = valueDes;
          break;
        case r'assessment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentId = valueDes;
          break;
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveRecordAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveRecordAssessmentDtoBuilder();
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
