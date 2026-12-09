//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'full_platform_coverage_counts_dto.g.dart';

/// FullPlatformCoverageCountsDto
///
/// Properties:
/// * [unmappedRequiredOutcome]
/// * [missingCountryInstitutionEvidence]
/// * [requiredCells]
/// * [evidencedCells]
@BuiltValue()
abstract class FullPlatformCoverageCountsDto
    implements
        Built<
          FullPlatformCoverageCountsDto,
          FullPlatformCoverageCountsDtoBuilder
        > {
  @BuiltValueField(wireName: r'unmapped_required_outcome')
  num get unmappedRequiredOutcome;

  @BuiltValueField(wireName: r'missing_country_institution_evidence')
  num get missingCountryInstitutionEvidence;

  @BuiltValueField(wireName: r'required_cells')
  num get requiredCells;

  @BuiltValueField(wireName: r'evidenced_cells')
  num get evidencedCells;

  FullPlatformCoverageCountsDto._();

  factory FullPlatformCoverageCountsDto([
    void updates(FullPlatformCoverageCountsDtoBuilder b),
  ]) = _$FullPlatformCoverageCountsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FullPlatformCoverageCountsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FullPlatformCoverageCountsDto> get serializer =>
      _$FullPlatformCoverageCountsDtoSerializer();
}

class _$FullPlatformCoverageCountsDtoSerializer
    implements PrimitiveSerializer<FullPlatformCoverageCountsDto> {
  @override
  final Iterable<Type> types = const [
    FullPlatformCoverageCountsDto,
    _$FullPlatformCoverageCountsDto,
  ];

  @override
  final String wireName = r'FullPlatformCoverageCountsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FullPlatformCoverageCountsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'unmapped_required_outcome';
    yield serializers.serialize(
      object.unmappedRequiredOutcome,
      specifiedType: const FullType(num),
    );
    yield r'missing_country_institution_evidence';
    yield serializers.serialize(
      object.missingCountryInstitutionEvidence,
      specifiedType: const FullType(num),
    );
    yield r'required_cells';
    yield serializers.serialize(
      object.requiredCells,
      specifiedType: const FullType(num),
    );
    yield r'evidenced_cells';
    yield serializers.serialize(
      object.evidencedCells,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FullPlatformCoverageCountsDto object, {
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
    required FullPlatformCoverageCountsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'unmapped_required_outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.unmappedRequiredOutcome = valueDes;
          break;
        case r'missing_country_institution_evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.missingCountryInstitutionEvidence = valueDes;
          break;
        case r'required_cells':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.requiredCells = valueDes;
          break;
        case r'evidenced_cells':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.evidencedCells = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FullPlatformCoverageCountsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FullPlatformCoverageCountsDtoBuilder();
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
