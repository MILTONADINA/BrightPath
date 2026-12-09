//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_decision_score_evidence_view_dto.g.dart';

/// AdmissionsDecisionScoreEvidenceViewDto
///
/// Properties:
/// * [label]
/// * [value]
/// * [scaleMax]
/// * [sourceRef]
@BuiltValue()
abstract class AdmissionsDecisionScoreEvidenceViewDto
    implements
        Built<
          AdmissionsDecisionScoreEvidenceViewDto,
          AdmissionsDecisionScoreEvidenceViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'label')
  AdmissionsDecisionScoreEvidenceViewDtoLabelEnum get label;
  // enum labelEnum {  EVIDENCE_ONLY,  };

  @BuiltValueField(wireName: r'value')
  num get value;

  @BuiltValueField(wireName: r'scale_max')
  num get scaleMax;

  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  AdmissionsDecisionScoreEvidenceViewDto._();

  factory AdmissionsDecisionScoreEvidenceViewDto([
    void updates(AdmissionsDecisionScoreEvidenceViewDtoBuilder b),
  ]) = _$AdmissionsDecisionScoreEvidenceViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsDecisionScoreEvidenceViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsDecisionScoreEvidenceViewDto> get serializer =>
      _$AdmissionsDecisionScoreEvidenceViewDtoSerializer();
}

class _$AdmissionsDecisionScoreEvidenceViewDtoSerializer
    implements PrimitiveSerializer<AdmissionsDecisionScoreEvidenceViewDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsDecisionScoreEvidenceViewDto,
    _$AdmissionsDecisionScoreEvidenceViewDto,
  ];

  @override
  final String wireName = r'AdmissionsDecisionScoreEvidenceViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsDecisionScoreEvidenceViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(
        AdmissionsDecisionScoreEvidenceViewDtoLabelEnum,
      ),
    );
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
    AdmissionsDecisionScoreEvidenceViewDto object, {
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
    required AdmissionsDecisionScoreEvidenceViewDtoBuilder result,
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
                      AdmissionsDecisionScoreEvidenceViewDtoLabelEnum,
                    ),
                  )
                  as AdmissionsDecisionScoreEvidenceViewDtoLabelEnum;
          result.label = valueDes;
          break;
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
  AdmissionsDecisionScoreEvidenceViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsDecisionScoreEvidenceViewDtoBuilder();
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

class AdmissionsDecisionScoreEvidenceViewDtoLabelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EVIDENCE_ONLY')
  static const AdmissionsDecisionScoreEvidenceViewDtoLabelEnum EVIDENCE_ONLY =
      _$admissionsDecisionScoreEvidenceViewDtoLabelEnum_EVIDENCE_ONLY;

  static Serializer<AdmissionsDecisionScoreEvidenceViewDtoLabelEnum>
  get serializer => _$admissionsDecisionScoreEvidenceViewDtoLabelEnumSerializer;

  const AdmissionsDecisionScoreEvidenceViewDtoLabelEnum._(String name)
    : super(name);

  static BuiltSet<AdmissionsDecisionScoreEvidenceViewDtoLabelEnum> get values =>
      _$admissionsDecisionScoreEvidenceViewDtoLabelEnumValues;
  static AdmissionsDecisionScoreEvidenceViewDtoLabelEnum valueOf(String name) =>
      _$admissionsDecisionScoreEvidenceViewDtoLabelEnumValueOf(name);
}
