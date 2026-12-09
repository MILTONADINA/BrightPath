//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/staff_payroll_calculation_policy_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/staff_payroll_line_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_payroll_calculation_result_dto.g.dart';

/// StaffPayrollCalculationResultDto
///
/// Properties:
/// * [cohortDigest]
/// * [cohortVersion]
/// * [ruleSetId]
/// * [provenanceRef]
/// * [currency]
/// * [policy]
/// * [lines]
/// * [contentDigest]
@BuiltValue()
abstract class StaffPayrollCalculationResultDto
    implements
        Built<
          StaffPayrollCalculationResultDto,
          StaffPayrollCalculationResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'cohortDigest')
  String get cohortDigest;

  @BuiltValueField(wireName: r'cohortVersion')
  int? get cohortVersion;

  @BuiltValueField(wireName: r'ruleSetId')
  String get ruleSetId;

  @BuiltValueField(wireName: r'provenanceRef')
  String get provenanceRef;

  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'policy')
  StaffPayrollCalculationPolicyDto get policy;

  @BuiltValueField(wireName: r'lines')
  BuiltList<StaffPayrollLineDto> get lines;

  @BuiltValueField(wireName: r'contentDigest')
  String get contentDigest;

  StaffPayrollCalculationResultDto._();

  factory StaffPayrollCalculationResultDto([
    void updates(StaffPayrollCalculationResultDtoBuilder b),
  ]) = _$StaffPayrollCalculationResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffPayrollCalculationResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffPayrollCalculationResultDto> get serializer =>
      _$StaffPayrollCalculationResultDtoSerializer();
}

class _$StaffPayrollCalculationResultDtoSerializer
    implements PrimitiveSerializer<StaffPayrollCalculationResultDto> {
  @override
  final Iterable<Type> types = const [
    StaffPayrollCalculationResultDto,
    _$StaffPayrollCalculationResultDto,
  ];

  @override
  final String wireName = r'StaffPayrollCalculationResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffPayrollCalculationResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'cohortDigest';
    yield serializers.serialize(
      object.cohortDigest,
      specifiedType: const FullType(String),
    );
    yield r'cohortVersion';
    yield object.cohortVersion == null
        ? null
        : serializers.serialize(
            object.cohortVersion,
            specifiedType: const FullType.nullable(int),
          );
    yield r'ruleSetId';
    yield serializers.serialize(
      object.ruleSetId,
      specifiedType: const FullType(String),
    );
    yield r'provenanceRef';
    yield serializers.serialize(
      object.provenanceRef,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'policy';
    yield serializers.serialize(
      object.policy,
      specifiedType: const FullType(StaffPayrollCalculationPolicyDto),
    );
    yield r'lines';
    yield serializers.serialize(
      object.lines,
      specifiedType: const FullType(BuiltList, [FullType(StaffPayrollLineDto)]),
    );
    yield r'contentDigest';
    yield serializers.serialize(
      object.contentDigest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffPayrollCalculationResultDto object, {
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
    required StaffPayrollCalculationResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'cohortDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortDigest = valueDes;
          break;
        case r'cohortVersion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.cohortVersion = valueDes;
          break;
        case r'ruleSetId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ruleSetId = valueDes;
          break;
        case r'provenanceRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.provenanceRef = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffPayrollCalculationPolicyDto,
                    ),
                  )
                  as StaffPayrollCalculationPolicyDto;
          result.policy.replace(valueDes);
          break;
        case r'lines':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StaffPayrollLineDto),
                    ]),
                  )
                  as BuiltList<StaffPayrollLineDto>;
          result.lines.replace(valueDes);
          break;
        case r'contentDigest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffPayrollCalculationResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffPayrollCalculationResultDtoBuilder();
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
