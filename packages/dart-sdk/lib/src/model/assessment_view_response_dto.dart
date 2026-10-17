//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/assessment_reply_dto.dart';
import 'package:brightpath_api/src/model/assessment_evidence_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_view_response_dto.g.dart';

/// AssessmentViewResponseDto
///
/// Properties:
/// * [assessmentId]
/// * [version]
/// * [purpose]
/// * [evidence]
/// * [criteriaVersion]
/// * [reasons]
/// * [ratings]
/// * [canRespond]
/// * [canAppeal]
/// * [conflictCheck] - Only the assessor sees the conflict check
/// * [responses]
@BuiltValue()
abstract class AssessmentViewResponseDto
    implements
        Built<AssessmentViewResponseDto, AssessmentViewResponseDtoBuilder> {
  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'purpose')
  AssessmentViewResponseDtoPurposeEnum get purpose;
  // enum purposeEnum {  PERFORMANCE_REVIEW,  DEVELOPMENT,  };

  @BuiltValueField(wireName: r'evidence')
  BuiltList<AssessmentEvidenceDto> get evidence;

  @BuiltValueField(wireName: r'criteria_version')
  num get criteriaVersion;

  @BuiltValueField(wireName: r'reasons')
  String get reasons;

  @BuiltValueField(wireName: r'ratings')
  BuiltMap<String, JsonObject?> get ratings;

  @BuiltValueField(wireName: r'can_respond')
  bool get canRespond;

  @BuiltValueField(wireName: r'can_appeal')
  bool get canAppeal;

  /// Only the assessor sees the conflict check
  @BuiltValueField(wireName: r'conflict_check')
  BuiltMap<String, JsonObject?>? get conflictCheck;

  @BuiltValueField(wireName: r'responses')
  BuiltList<AssessmentReplyDto> get responses;

  AssessmentViewResponseDto._();

  factory AssessmentViewResponseDto([
    void updates(AssessmentViewResponseDtoBuilder b),
  ]) = _$AssessmentViewResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentViewResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentViewResponseDto> get serializer =>
      _$AssessmentViewResponseDtoSerializer();
}

class _$AssessmentViewResponseDtoSerializer
    implements PrimitiveSerializer<AssessmentViewResponseDto> {
  @override
  final Iterable<Type> types = const [
    AssessmentViewResponseDto,
    _$AssessmentViewResponseDto,
  ];

  @override
  final String wireName = r'AssessmentViewResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentViewResponseDto object, {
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
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(AssessmentViewResponseDtoPurposeEnum),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(BuiltList, [
        FullType(AssessmentEvidenceDto),
      ]),
    );
    yield r'criteria_version';
    yield serializers.serialize(
      object.criteriaVersion,
      specifiedType: const FullType(num),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(String),
    );
    yield r'ratings';
    yield serializers.serialize(
      object.ratings,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'can_respond';
    yield serializers.serialize(
      object.canRespond,
      specifiedType: const FullType(bool),
    );
    yield r'can_appeal';
    yield serializers.serialize(
      object.canAppeal,
      specifiedType: const FullType(bool),
    );
    if (object.conflictCheck != null) {
      yield r'conflict_check';
      yield serializers.serialize(
        object.conflictCheck,
        specifiedType: const FullType(BuiltMap, [
          FullType(String),
          FullType.nullable(JsonObject),
        ]),
      );
    }
    yield r'responses';
    yield serializers.serialize(
      object.responses,
      specifiedType: const FullType(BuiltList, [FullType(AssessmentReplyDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentViewResponseDto object, {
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
    required AssessmentViewResponseDtoBuilder result,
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
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssessmentViewResponseDtoPurposeEnum),
          ) as AssessmentViewResponseDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(AssessmentEvidenceDto),
            ]),
          ) as BuiltList<AssessmentEvidenceDto>;
          result.evidence.replace(valueDes);
          break;
        case r'criteria_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.criteriaVersion = valueDes;
          break;
        case r'reasons':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reasons = valueDes;
          break;
        case r'ratings':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          ) as BuiltMap<String, JsonObject?>;
          result.ratings.replace(valueDes);
          break;
        case r'can_respond':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.canRespond = valueDes;
          break;
        case r'can_appeal':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.canAppeal = valueDes;
          break;
        case r'conflict_check':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          ) as BuiltMap<String, JsonObject?>;
          result.conflictCheck.replace(valueDes);
          break;
        case r'responses':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(AssessmentReplyDto),
            ]),
          ) as BuiltList<AssessmentReplyDto>;
          result.responses.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssessmentViewResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentViewResponseDtoBuilder();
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

class AssessmentViewResponseDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PERFORMANCE_REVIEW')
  static const AssessmentViewResponseDtoPurposeEnum PERFORMANCE_REVIEW =
      _$assessmentViewResponseDtoPurposeEnum_PERFORMANCE_REVIEW;
  @BuiltValueEnumConst(wireName: r'DEVELOPMENT')
  static const AssessmentViewResponseDtoPurposeEnum DEVELOPMENT =
      _$assessmentViewResponseDtoPurposeEnum_DEVELOPMENT;

  static Serializer<AssessmentViewResponseDtoPurposeEnum> get serializer =>
      _$assessmentViewResponseDtoPurposeEnumSerializer;

  const AssessmentViewResponseDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<AssessmentViewResponseDtoPurposeEnum> get values =>
      _$assessmentViewResponseDtoPurposeEnumValues;
  static AssessmentViewResponseDtoPurposeEnum valueOf(String name) =>
      _$assessmentViewResponseDtoPurposeEnumValueOf(name);
}
