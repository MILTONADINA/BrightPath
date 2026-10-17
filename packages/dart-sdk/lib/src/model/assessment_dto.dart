//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/source_ref_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_dto.g.dart';

/// AssessmentDto
///
/// Properties:
/// * [staffId] - Employee being assessed
/// * [assessmentId] - Required when correcting an assessment
/// * [criteriaVersion] - Criteria version the assessor used
/// * [purpose]
/// * [ratings] - Rating per criterion code of the criteria version: a number or a short label
/// * [reasons]
/// * [sources]
/// * [expectedVersion] - Latest assessment version the caller saw (0 for a new one)
/// * [correctsVersion] - Earlier version this one corrects
/// * [declaredConflict] - The assessor declares a conflict with the employee
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class AssessmentDto
    implements Built<AssessmentDto, AssessmentDtoBuilder> {
  /// Employee being assessed
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  /// Required when correcting an assessment
  @BuiltValueField(wireName: r'assessment_id')
  String? get assessmentId;

  /// Criteria version the assessor used
  @BuiltValueField(wireName: r'criteria_version')
  num get criteriaVersion;

  @BuiltValueField(wireName: r'purpose')
  AssessmentDtoPurposeEnum get purpose;
  // enum purposeEnum {  PERFORMANCE_REVIEW,  DEVELOPMENT,  };

  /// Rating per criterion code of the criteria version: a number or a short label
  @BuiltValueField(wireName: r'ratings')
  BuiltMap<String, JsonObject?> get ratings;

  @BuiltValueField(wireName: r'reasons')
  String get reasons;

  @BuiltValueField(wireName: r'sources')
  BuiltList<SourceRefDto> get sources;

  /// Latest assessment version the caller saw (0 for a new one)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// Earlier version this one corrects
  @BuiltValueField(wireName: r'corrects_version')
  num? get correctsVersion;

  /// The assessor declares a conflict with the employee
  @BuiltValueField(wireName: r'declared_conflict')
  bool? get declaredConflict;

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AssessmentDto._();

  factory AssessmentDto([void updates(AssessmentDtoBuilder b)]) =
      _$AssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentDto> get serializer =>
      _$AssessmentDtoSerializer();
}

class _$AssessmentDtoSerializer implements PrimitiveSerializer<AssessmentDto> {
  @override
  final Iterable<Type> types = const [AssessmentDto, _$AssessmentDto];

  @override
  final String wireName = r'AssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    if (object.assessmentId != null) {
      yield r'assessment_id';
      yield serializers.serialize(
        object.assessmentId,
        specifiedType: const FullType(String),
      );
    }
    yield r'criteria_version';
    yield serializers.serialize(
      object.criteriaVersion,
      specifiedType: const FullType(num),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(AssessmentDtoPurposeEnum),
    );
    yield r'ratings';
    yield serializers.serialize(
      object.ratings,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(String),
    );
    yield r'sources';
    yield serializers.serialize(
      object.sources,
      specifiedType: const FullType(BuiltList, [FullType(SourceRefDto)]),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    if (object.correctsVersion != null) {
      yield r'corrects_version';
      yield serializers.serialize(
        object.correctsVersion,
        specifiedType: const FullType(num),
      );
    }
    if (object.declaredConflict != null) {
      yield r'declared_conflict';
      yield serializers.serialize(
        object.declaredConflict,
        specifiedType: const FullType(bool),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentDto object, {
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
    required AssessmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'assessment_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.assessmentId = valueDes;
          break;
        case r'criteria_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.criteriaVersion = valueDes;
          break;
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssessmentDtoPurposeEnum),
          ) as AssessmentDtoPurposeEnum;
          result.purpose = valueDes;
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
        case r'reasons':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reasons = valueDes;
          break;
        case r'sources':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(SourceRefDto)]),
          ) as BuiltList<SourceRefDto>;
          result.sources.replace(valueDes);
          break;
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        case r'corrects_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.correctsVersion = valueDes;
          break;
        case r'declared_conflict':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.declaredConflict = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentDtoBuilder();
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

class AssessmentDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PERFORMANCE_REVIEW')
  static const AssessmentDtoPurposeEnum PERFORMANCE_REVIEW =
      _$assessmentDtoPurposeEnum_PERFORMANCE_REVIEW;
  @BuiltValueEnumConst(wireName: r'DEVELOPMENT')
  static const AssessmentDtoPurposeEnum DEVELOPMENT =
      _$assessmentDtoPurposeEnum_DEVELOPMENT;

  static Serializer<AssessmentDtoPurposeEnum> get serializer =>
      _$assessmentDtoPurposeEnumSerializer;

  const AssessmentDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<AssessmentDtoPurposeEnum> get values =>
      _$assessmentDtoPurposeEnumValues;
  static AssessmentDtoPurposeEnum valueOf(String name) =>
      _$assessmentDtoPurposeEnumValueOf(name);
}
