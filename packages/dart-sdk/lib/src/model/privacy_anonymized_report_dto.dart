//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/privacy_anonymized_report_cell_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_anonymized_report_dto.g.dart';

/// PrivacyAnonymizedReportDto
///
/// Properties:
/// * [label]
/// * [projectionId]
/// * [analysisVersion]
/// * [minimumCohort]
/// * [cohortSize] - Exact learner cohort size
/// * [denominator] - Exact record denominator; null below the minimum cohort
/// * [cells]
@BuiltValue()
abstract class PrivacyAnonymizedReportDto
    implements
        Built<PrivacyAnonymizedReportDto, PrivacyAnonymizedReportDtoBuilder> {
  @BuiltValueField(wireName: r'label')
  PrivacyAnonymizedReportDtoLabelEnum get label;
  // enum labelEnum {  ANONYMIZED,  };

  @BuiltValueField(wireName: r'projectionId')
  String get projectionId;

  @BuiltValueField(wireName: r'analysisVersion')
  num get analysisVersion;

  @BuiltValueField(wireName: r'minimumCohort')
  num get minimumCohort;

  /// Exact learner cohort size
  @BuiltValueField(wireName: r'cohortSize')
  num get cohortSize;

  /// Exact record denominator; null below the minimum cohort
  @BuiltValueField(wireName: r'denominator')
  num? get denominator;

  @BuiltValueField(wireName: r'cells')
  BuiltList<PrivacyAnonymizedReportCellDto> get cells;

  PrivacyAnonymizedReportDto._();

  factory PrivacyAnonymizedReportDto([
    void updates(PrivacyAnonymizedReportDtoBuilder b),
  ]) = _$PrivacyAnonymizedReportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyAnonymizedReportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyAnonymizedReportDto> get serializer =>
      _$PrivacyAnonymizedReportDtoSerializer();
}

class _$PrivacyAnonymizedReportDtoSerializer
    implements PrimitiveSerializer<PrivacyAnonymizedReportDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyAnonymizedReportDto,
    _$PrivacyAnonymizedReportDto,
  ];

  @override
  final String wireName = r'PrivacyAnonymizedReportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyAnonymizedReportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(PrivacyAnonymizedReportDtoLabelEnum),
    );
    yield r'projectionId';
    yield serializers.serialize(
      object.projectionId,
      specifiedType: const FullType(String),
    );
    yield r'analysisVersion';
    yield serializers.serialize(
      object.analysisVersion,
      specifiedType: const FullType(num),
    );
    yield r'minimumCohort';
    yield serializers.serialize(
      object.minimumCohort,
      specifiedType: const FullType(num),
    );
    yield r'cohortSize';
    yield serializers.serialize(
      object.cohortSize,
      specifiedType: const FullType(num),
    );
    yield r'denominator';
    yield object.denominator == null
        ? null
        : serializers.serialize(
            object.denominator,
            specifiedType: const FullType.nullable(num),
          );
    yield r'cells';
    yield serializers.serialize(
      object.cells,
      specifiedType: const FullType(BuiltList, [
        FullType(PrivacyAnonymizedReportCellDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyAnonymizedReportDto object, {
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
    required PrivacyAnonymizedReportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyAnonymizedReportDtoLabelEnum,
                    ),
                  )
                  as PrivacyAnonymizedReportDtoLabelEnum;
          result.label = valueDes;
          break;
        case r'projectionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.projectionId = valueDes;
          break;
        case r'analysisVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.analysisVersion = valueDes;
          break;
        case r'minimumCohort':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.minimumCohort = valueDes;
          break;
        case r'cohortSize':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.cohortSize = valueDes;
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
        case r'cells':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrivacyAnonymizedReportCellDto),
                    ]),
                  )
                  as BuiltList<PrivacyAnonymizedReportCellDto>;
          result.cells.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyAnonymizedReportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyAnonymizedReportDtoBuilder();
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

class PrivacyAnonymizedReportDtoLabelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ANONYMIZED')
  static const PrivacyAnonymizedReportDtoLabelEnum ANONYMIZED =
      _$privacyAnonymizedReportDtoLabelEnum_ANONYMIZED;

  static Serializer<PrivacyAnonymizedReportDtoLabelEnum> get serializer =>
      _$privacyAnonymizedReportDtoLabelEnumSerializer;

  const PrivacyAnonymizedReportDtoLabelEnum._(String name) : super(name);

  static BuiltSet<PrivacyAnonymizedReportDtoLabelEnum> get values =>
      _$privacyAnonymizedReportDtoLabelEnumValues;
  static PrivacyAnonymizedReportDtoLabelEnum valueOf(String name) =>
      _$privacyAnonymizedReportDtoLabelEnumValueOf(name);
}
