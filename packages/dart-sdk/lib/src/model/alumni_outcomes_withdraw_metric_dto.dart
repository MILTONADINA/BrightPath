//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_withdraw_metric_dto.g.dart';

/// AlumniOutcomesWithdrawMetricDto
///
/// Properties:
/// * [organizationId]
/// * [expectedVersion] - Compare-and-set version
/// * [reasonCode]
/// * [correctionRef] - Correction record reference
@BuiltValue()
abstract class AlumniOutcomesWithdrawMetricDto
    implements
        Built<
          AlumniOutcomesWithdrawMetricDto,
          AlumniOutcomesWithdrawMetricDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Compare-and-set version
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'reason_code')
  AlumniOutcomesWithdrawMetricDtoReasonCodeEnum get reasonCode;
  // enum reasonCodeEnum {  SOURCE_EVIDENCE_MISSING,  NONRESPONSE_EVIDENCE_MISSING,  DENOMINATOR_INVALID,  CORRECTION_ISSUED,  SMALL_COHORT_DISCLOSURE,  };

  /// Correction record reference
  @BuiltValueField(wireName: r'correction_ref')
  String get correctionRef;

  AlumniOutcomesWithdrawMetricDto._();

  factory AlumniOutcomesWithdrawMetricDto([
    void updates(AlumniOutcomesWithdrawMetricDtoBuilder b),
  ]) = _$AlumniOutcomesWithdrawMetricDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesWithdrawMetricDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesWithdrawMetricDto> get serializer =>
      _$AlumniOutcomesWithdrawMetricDtoSerializer();
}

class _$AlumniOutcomesWithdrawMetricDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesWithdrawMetricDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesWithdrawMetricDto,
    _$AlumniOutcomesWithdrawMetricDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesWithdrawMetricDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesWithdrawMetricDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(
        AlumniOutcomesWithdrawMetricDtoReasonCodeEnum,
      ),
    );
    yield r'correction_ref';
    yield serializers.serialize(
      object.correctionRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesWithdrawMetricDto object, {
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
    required AlumniOutcomesWithdrawMetricDtoBuilder result,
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniOutcomesWithdrawMetricDtoReasonCodeEnum,
                    ),
                  )
                  as AlumniOutcomesWithdrawMetricDtoReasonCodeEnum;
          result.reasonCode = valueDes;
          break;
        case r'correction_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctionRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesWithdrawMetricDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesWithdrawMetricDtoBuilder();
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

class AlumniOutcomesWithdrawMetricDtoReasonCodeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SOURCE_EVIDENCE_MISSING')
  static const AlumniOutcomesWithdrawMetricDtoReasonCodeEnum
  SOURCE_EVIDENCE_MISSING =
      _$alumniOutcomesWithdrawMetricDtoReasonCodeEnum_SOURCE_EVIDENCE_MISSING;
  @BuiltValueEnumConst(wireName: r'NONRESPONSE_EVIDENCE_MISSING')
  static const AlumniOutcomesWithdrawMetricDtoReasonCodeEnum
  NONRESPONSE_EVIDENCE_MISSING =
      _$alumniOutcomesWithdrawMetricDtoReasonCodeEnum_NONRESPONSE_EVIDENCE_MISSING;
  @BuiltValueEnumConst(wireName: r'DENOMINATOR_INVALID')
  static const AlumniOutcomesWithdrawMetricDtoReasonCodeEnum
  DENOMINATOR_INVALID =
      _$alumniOutcomesWithdrawMetricDtoReasonCodeEnum_DENOMINATOR_INVALID;
  @BuiltValueEnumConst(wireName: r'CORRECTION_ISSUED')
  static const AlumniOutcomesWithdrawMetricDtoReasonCodeEnum CORRECTION_ISSUED =
      _$alumniOutcomesWithdrawMetricDtoReasonCodeEnum_CORRECTION_ISSUED;
  @BuiltValueEnumConst(wireName: r'SMALL_COHORT_DISCLOSURE')
  static const AlumniOutcomesWithdrawMetricDtoReasonCodeEnum
  SMALL_COHORT_DISCLOSURE =
      _$alumniOutcomesWithdrawMetricDtoReasonCodeEnum_SMALL_COHORT_DISCLOSURE;

  static Serializer<AlumniOutcomesWithdrawMetricDtoReasonCodeEnum>
  get serializer => _$alumniOutcomesWithdrawMetricDtoReasonCodeEnumSerializer;

  const AlumniOutcomesWithdrawMetricDtoReasonCodeEnum._(String name)
    : super(name);

  static BuiltSet<AlumniOutcomesWithdrawMetricDtoReasonCodeEnum> get values =>
      _$alumniOutcomesWithdrawMetricDtoReasonCodeEnumValues;
  static AlumniOutcomesWithdrawMetricDtoReasonCodeEnum valueOf(String name) =>
      _$alumniOutcomesWithdrawMetricDtoReasonCodeEnumValueOf(name);
}
