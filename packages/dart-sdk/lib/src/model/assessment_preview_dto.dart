//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_preview_dto.g.dart';

/// AssessmentPreviewDto
///
/// Properties:
/// * [preview]
/// * [outcome]
/// * [contribution] - Exact contribution before rounding; null unless ENTERED
/// * [roundedContribution]
/// * [roundingPolicy]
@BuiltValue()
abstract class AssessmentPreviewDto
    implements Built<AssessmentPreviewDto, AssessmentPreviewDtoBuilder> {
  @BuiltValueField(wireName: r'preview')
  bool get preview;

  @BuiltValueField(wireName: r'outcome')
  AssessmentPreviewDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  ENTERED,  NOT_ENTERED,  NOT_COUNTED,  };

  /// Exact contribution before rounding; null unless ENTERED
  @BuiltValueField(wireName: r'contribution')
  String? get contribution;

  @BuiltValueField(wireName: r'rounded_contribution')
  String? get roundedContribution;

  @BuiltValueField(wireName: r'rounding_policy')
  AssessmentPreviewDtoRoundingPolicyEnum get roundingPolicy;
  // enum roundingPolicyEnum {  HALF_UP_2DP,  };

  AssessmentPreviewDto._();

  factory AssessmentPreviewDto([void updates(AssessmentPreviewDtoBuilder b)]) =
      _$AssessmentPreviewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentPreviewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentPreviewDto> get serializer =>
      _$AssessmentPreviewDtoSerializer();
}

class _$AssessmentPreviewDtoSerializer
    implements PrimitiveSerializer<AssessmentPreviewDto> {
  @override
  final Iterable<Type> types = const [
    AssessmentPreviewDto,
    _$AssessmentPreviewDto,
  ];

  @override
  final String wireName = r'AssessmentPreviewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentPreviewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'preview';
    yield serializers.serialize(
      object.preview,
      specifiedType: const FullType(bool),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(AssessmentPreviewDtoOutcomeEnum),
    );
    yield r'contribution';
    yield object.contribution == null
        ? null
        : serializers.serialize(
            object.contribution,
            specifiedType: const FullType.nullable(String),
          );
    yield r'rounded_contribution';
    yield object.roundedContribution == null
        ? null
        : serializers.serialize(
            object.roundedContribution,
            specifiedType: const FullType.nullable(String),
          );
    yield r'rounding_policy';
    yield serializers.serialize(
      object.roundingPolicy,
      specifiedType: const FullType(AssessmentPreviewDtoRoundingPolicyEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentPreviewDto object, {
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
    required AssessmentPreviewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'preview':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.preview = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssessmentPreviewDtoOutcomeEnum,
                    ),
                  )
                  as AssessmentPreviewDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'contribution':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.contribution = valueDes;
          break;
        case r'rounded_contribution':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.roundedContribution = valueDes;
          break;
        case r'rounding_policy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssessmentPreviewDtoRoundingPolicyEnum,
                    ),
                  )
                  as AssessmentPreviewDtoRoundingPolicyEnum;
          result.roundingPolicy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssessmentPreviewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentPreviewDtoBuilder();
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

class AssessmentPreviewDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ENTERED')
  static const AssessmentPreviewDtoOutcomeEnum ENTERED =
      _$assessmentPreviewDtoOutcomeEnum_ENTERED;
  @BuiltValueEnumConst(wireName: r'NOT_ENTERED')
  static const AssessmentPreviewDtoOutcomeEnum NOT_ENTERED =
      _$assessmentPreviewDtoOutcomeEnum_NOT_ENTERED;
  @BuiltValueEnumConst(wireName: r'NOT_COUNTED')
  static const AssessmentPreviewDtoOutcomeEnum NOT_COUNTED =
      _$assessmentPreviewDtoOutcomeEnum_NOT_COUNTED;

  static Serializer<AssessmentPreviewDtoOutcomeEnum> get serializer =>
      _$assessmentPreviewDtoOutcomeEnumSerializer;

  const AssessmentPreviewDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<AssessmentPreviewDtoOutcomeEnum> get values =>
      _$assessmentPreviewDtoOutcomeEnumValues;
  static AssessmentPreviewDtoOutcomeEnum valueOf(String name) =>
      _$assessmentPreviewDtoOutcomeEnumValueOf(name);
}

class AssessmentPreviewDtoRoundingPolicyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'HALF_UP_2DP')
  static const AssessmentPreviewDtoRoundingPolicyEnum hALFUP2DP =
      _$assessmentPreviewDtoRoundingPolicyEnum_hALFUP2DP;

  static Serializer<AssessmentPreviewDtoRoundingPolicyEnum> get serializer =>
      _$assessmentPreviewDtoRoundingPolicyEnumSerializer;

  const AssessmentPreviewDtoRoundingPolicyEnum._(String name) : super(name);

  static BuiltSet<AssessmentPreviewDtoRoundingPolicyEnum> get values =>
      _$assessmentPreviewDtoRoundingPolicyEnumValues;
  static AssessmentPreviewDtoRoundingPolicyEnum valueOf(String name) =>
      _$assessmentPreviewDtoRoundingPolicyEnumValueOf(name);
}
