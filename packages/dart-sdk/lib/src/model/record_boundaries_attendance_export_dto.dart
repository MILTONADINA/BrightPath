//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_boundaries_attendance_export_disclosure_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundaries_attendance_export_dto.g.dart';

/// RecordBoundariesAttendanceExportDto
///
/// Properties:
/// * [id]
/// * [cohortId]
/// * [purpose]
/// * [periodFrom]
/// * [periodTo]
/// * [asOf] - The one as-of point the cohort was read at
/// * [policyVersionIds] - Exact attendance policy version(s) the marks were committed under
/// * [sourceDigest] - sha256 of the exact sessions, commits and corrections read
/// * [artifactDigest] - sha256 of the artifact
/// * [completeness] - Only a complete input produces an artifact
/// * [suppressed] - True when the cohort is below the suppression floor (no rows, no counts)
/// * [suppressionFloor]
/// * [sessionCount]
/// * [numerator] - Null when suppressed
/// * [denominator] - Null when suppressed
/// * [rateBasis]
/// * [artifact] - The export artifact (redacted: learner ids only, no names)
/// * [generatedAt]
/// * [disclosure]
@BuiltValue()
abstract class RecordBoundariesAttendanceExportDto
    implements
        Built<
          RecordBoundariesAttendanceExportDto,
          RecordBoundariesAttendanceExportDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'cohort_id')
  String get cohortId;

  @BuiltValueField(wireName: r'purpose')
  RecordBoundariesAttendanceExportDtoPurposeEnum get purpose;
  // enum purposeEnum {  STAFF_INTERNAL_COHORT_REGISTER,  };

  @BuiltValueField(wireName: r'period_from')
  Date get periodFrom;

  @BuiltValueField(wireName: r'period_to')
  Date get periodTo;

  /// The one as-of point the cohort was read at
  @BuiltValueField(wireName: r'as_of')
  DateTime get asOf;

  /// Exact attendance policy version(s) the marks were committed under
  @BuiltValueField(wireName: r'policy_version_ids')
  BuiltList<String> get policyVersionIds;

  /// sha256 of the exact sessions, commits and corrections read
  @BuiltValueField(wireName: r'source_digest')
  String get sourceDigest;

  /// sha256 of the artifact
  @BuiltValueField(wireName: r'artifact_digest')
  String get artifactDigest;

  /// Only a complete input produces an artifact
  @BuiltValueField(wireName: r'completeness')
  RecordBoundariesAttendanceExportDtoCompletenessEnum get completeness;
  // enum completenessEnum {  COMPLETE,  };

  /// True when the cohort is below the suppression floor (no rows, no counts)
  @BuiltValueField(wireName: r'suppressed')
  bool get suppressed;

  @BuiltValueField(wireName: r'suppression_floor')
  num get suppressionFloor;

  @BuiltValueField(wireName: r'session_count')
  num get sessionCount;

  /// Null when suppressed
  @BuiltValueField(wireName: r'numerator')
  num? get numerator;

  /// Null when suppressed
  @BuiltValueField(wireName: r'denominator')
  num? get denominator;

  @BuiltValueField(wireName: r'rate_basis')
  String get rateBasis;

  /// The export artifact (redacted: learner ids only, no names)
  @BuiltValueField(wireName: r'artifact')
  BuiltMap<String, JsonObject?> get artifact;

  @BuiltValueField(wireName: r'generated_at')
  DateTime get generatedAt;

  @BuiltValueField(wireName: r'disclosure')
  RecordBoundariesAttendanceExportDisclosureDto get disclosure;

  RecordBoundariesAttendanceExportDto._();

  factory RecordBoundariesAttendanceExportDto([
    void updates(RecordBoundariesAttendanceExportDtoBuilder b),
  ]) = _$RecordBoundariesAttendanceExportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundariesAttendanceExportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundariesAttendanceExportDto> get serializer =>
      _$RecordBoundariesAttendanceExportDtoSerializer();
}

class _$RecordBoundariesAttendanceExportDtoSerializer
    implements PrimitiveSerializer<RecordBoundariesAttendanceExportDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundariesAttendanceExportDto,
    _$RecordBoundariesAttendanceExportDto,
  ];

  @override
  final String wireName = r'RecordBoundariesAttendanceExportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundariesAttendanceExportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'cohort_id';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(
        RecordBoundariesAttendanceExportDtoPurposeEnum,
      ),
    );
    yield r'period_from';
    yield serializers.serialize(
      object.periodFrom,
      specifiedType: const FullType(Date),
    );
    yield r'period_to';
    yield serializers.serialize(
      object.periodTo,
      specifiedType: const FullType(Date),
    );
    yield r'as_of';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(DateTime),
    );
    yield r'policy_version_ids';
    yield serializers.serialize(
      object.policyVersionIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'source_digest';
    yield serializers.serialize(
      object.sourceDigest,
      specifiedType: const FullType(String),
    );
    yield r'artifact_digest';
    yield serializers.serialize(
      object.artifactDigest,
      specifiedType: const FullType(String),
    );
    yield r'completeness';
    yield serializers.serialize(
      object.completeness,
      specifiedType: const FullType(
        RecordBoundariesAttendanceExportDtoCompletenessEnum,
      ),
    );
    yield r'suppressed';
    yield serializers.serialize(
      object.suppressed,
      specifiedType: const FullType(bool),
    );
    yield r'suppression_floor';
    yield serializers.serialize(
      object.suppressionFloor,
      specifiedType: const FullType(num),
    );
    yield r'session_count';
    yield serializers.serialize(
      object.sessionCount,
      specifiedType: const FullType(num),
    );
    yield r'numerator';
    yield object.numerator == null
        ? null
        : serializers.serialize(
            object.numerator,
            specifiedType: const FullType.nullable(num),
          );
    yield r'denominator';
    yield object.denominator == null
        ? null
        : serializers.serialize(
            object.denominator,
            specifiedType: const FullType.nullable(num),
          );
    yield r'rate_basis';
    yield serializers.serialize(
      object.rateBasis,
      specifiedType: const FullType(String),
    );
    yield r'artifact';
    yield serializers.serialize(
      object.artifact,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'generated_at';
    yield serializers.serialize(
      object.generatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'disclosure';
    yield serializers.serialize(
      object.disclosure,
      specifiedType: const FullType(
        RecordBoundariesAttendanceExportDisclosureDto,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundariesAttendanceExportDto object, {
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
    required RecordBoundariesAttendanceExportDtoBuilder result,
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
        case r'cohort_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceExportDtoPurposeEnum,
                    ),
                  )
                  as RecordBoundariesAttendanceExportDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'period_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.periodFrom = valueDes;
          break;
        case r'period_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.periodTo = valueDes;
          break;
        case r'as_of':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.asOf = valueDes;
          break;
        case r'policy_version_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.policyVersionIds.replace(valueDes);
          break;
        case r'source_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceDigest = valueDes;
          break;
        case r'artifact_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.artifactDigest = valueDes;
          break;
        case r'completeness':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceExportDtoCompletenessEnum,
                    ),
                  )
                  as RecordBoundariesAttendanceExportDtoCompletenessEnum;
          result.completeness = valueDes;
          break;
        case r'suppressed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.suppressed = valueDes;
          break;
        case r'suppression_floor':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.suppressionFloor = valueDes;
          break;
        case r'session_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.sessionCount = valueDes;
          break;
        case r'numerator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.numerator = valueDes;
          break;
        case r'denominator':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.denominator = valueDes;
          break;
        case r'rate_basis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.rateBasis = valueDes;
          break;
        case r'artifact':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.artifact.replace(valueDes);
          break;
        case r'generated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.generatedAt = valueDes;
          break;
        case r'disclosure':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordBoundariesAttendanceExportDisclosureDto,
                    ),
                  )
                  as RecordBoundariesAttendanceExportDisclosureDto;
          result.disclosure.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundariesAttendanceExportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundariesAttendanceExportDtoBuilder();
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

class RecordBoundariesAttendanceExportDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'STAFF_INTERNAL_COHORT_REGISTER')
  static const RecordBoundariesAttendanceExportDtoPurposeEnum
  STAFF_INTERNAL_COHORT_REGISTER =
      _$recordBoundariesAttendanceExportDtoPurposeEnum_STAFF_INTERNAL_COHORT_REGISTER;

  static Serializer<RecordBoundariesAttendanceExportDtoPurposeEnum>
  get serializer => _$recordBoundariesAttendanceExportDtoPurposeEnumSerializer;

  const RecordBoundariesAttendanceExportDtoPurposeEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesAttendanceExportDtoPurposeEnum> get values =>
      _$recordBoundariesAttendanceExportDtoPurposeEnumValues;
  static RecordBoundariesAttendanceExportDtoPurposeEnum valueOf(String name) =>
      _$recordBoundariesAttendanceExportDtoPurposeEnumValueOf(name);
}

class RecordBoundariesAttendanceExportDtoCompletenessEnum extends EnumClass {
  /// Only a complete input produces an artifact
  @BuiltValueEnumConst(wireName: r'COMPLETE')
  static const RecordBoundariesAttendanceExportDtoCompletenessEnum COMPLETE =
      _$recordBoundariesAttendanceExportDtoCompletenessEnum_COMPLETE;

  static Serializer<RecordBoundariesAttendanceExportDtoCompletenessEnum>
  get serializer =>
      _$recordBoundariesAttendanceExportDtoCompletenessEnumSerializer;

  const RecordBoundariesAttendanceExportDtoCompletenessEnum._(String name)
    : super(name);

  static BuiltSet<RecordBoundariesAttendanceExportDtoCompletenessEnum>
  get values => _$recordBoundariesAttendanceExportDtoCompletenessEnumValues;
  static RecordBoundariesAttendanceExportDtoCompletenessEnum valueOf(
    String name,
  ) => _$recordBoundariesAttendanceExportDtoCompletenessEnumValueOf(name);
}
