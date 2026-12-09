//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_decision_score_evidence_dto.g.dart';

/// AdmissionsDecisionScoreEvidenceDto
///
/// Properties:
/// * [value] - Score value
/// * [scaleMax] - Scale maximum
/// * [sourceRef] - Opaque reference of the scoring source and its version
@BuiltValue()
abstract class AdmissionsDecisionScoreEvidenceDto
    implements
        Built<
          AdmissionsDecisionScoreEvidenceDto,
          AdmissionsDecisionScoreEvidenceDtoBuilder
        > {
  /// Score value
  @BuiltValueField(wireName: r'value')
  num get value;

  /// Scale maximum
  @BuiltValueField(wireName: r'scale_max')
  num get scaleMax;

  /// Opaque reference of the scoring source and its version
  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  AdmissionsDecisionScoreEvidenceDto._();

  factory AdmissionsDecisionScoreEvidenceDto([
    void updates(AdmissionsDecisionScoreEvidenceDtoBuilder b),
  ]) = _$AdmissionsDecisionScoreEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsDecisionScoreEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsDecisionScoreEvidenceDto> get serializer =>
      _$AdmissionsDecisionScoreEvidenceDtoSerializer();
}

class _$AdmissionsDecisionScoreEvidenceDtoSerializer
    implements PrimitiveSerializer<AdmissionsDecisionScoreEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsDecisionScoreEvidenceDto,
    _$AdmissionsDecisionScoreEvidenceDto,
  ];

  @override
  final String wireName = r'AdmissionsDecisionScoreEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsDecisionScoreEvidenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'value';
    yield serializers.serialize(
      object.value,
      specifiedType: const FullType(num),
    );
    yield r'scale_max';
    yield serializers.serialize(
      object.scaleMax,
      specifiedType: const FullType(num),
    );
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsDecisionScoreEvidenceDto object, {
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
    required AdmissionsDecisionScoreEvidenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'value':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.value = valueDes;
          break;
        case r'scale_max':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.scaleMax = valueDes;
          break;
        case r'source_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsDecisionScoreEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsDecisionScoreEvidenceDtoBuilder();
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
