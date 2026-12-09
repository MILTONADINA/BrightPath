//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_rules_composition_component_dto.g.dart';

/// InstitutionRulesCompositionComponentDto
///
/// Properties:
/// * [evidence]
/// * [satisfyingTerms]
/// * [minimumScore] - Exact decimal string.
/// * [maximumScore] - Exact decimal string.
@BuiltValue()
abstract class InstitutionRulesCompositionComponentDto
    implements
        Built<
          InstitutionRulesCompositionComponentDto,
          InstitutionRulesCompositionComponentDtoBuilder
        > {
  @BuiltValueField(wireName: r'evidence')
  InstitutionRulesCompositionComponentDtoEvidenceEnum get evidence;
  // enum evidenceEnum {  theory,  practical,  };

  @BuiltValueField(wireName: r'satisfying_terms')
  BuiltList<String>? get satisfyingTerms;

  /// Exact decimal string.
  @BuiltValueField(wireName: r'minimum_score')
  String? get minimumScore;

  /// Exact decimal string.
  @BuiltValueField(wireName: r'maximum_score')
  String? get maximumScore;

  InstitutionRulesCompositionComponentDto._();

  factory InstitutionRulesCompositionComponentDto([
    void updates(InstitutionRulesCompositionComponentDtoBuilder b),
  ]) = _$InstitutionRulesCompositionComponentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionRulesCompositionComponentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionRulesCompositionComponentDto> get serializer =>
      _$InstitutionRulesCompositionComponentDtoSerializer();
}

class _$InstitutionRulesCompositionComponentDtoSerializer
    implements PrimitiveSerializer<InstitutionRulesCompositionComponentDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionRulesCompositionComponentDto,
    _$InstitutionRulesCompositionComponentDto,
  ];

  @override
  final String wireName = r'InstitutionRulesCompositionComponentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionRulesCompositionComponentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(
        InstitutionRulesCompositionComponentDtoEvidenceEnum,
      ),
    );
    if (object.satisfyingTerms != null) {
      yield r'satisfying_terms';
      yield serializers.serialize(
        object.satisfyingTerms,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.minimumScore != null) {
      yield r'minimum_score';
      yield serializers.serialize(
        object.minimumScore,
        specifiedType: const FullType(String),
      );
    }
    if (object.maximumScore != null) {
      yield r'maximum_score';
      yield serializers.serialize(
        object.maximumScore,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionRulesCompositionComponentDto object, {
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
    required InstitutionRulesCompositionComponentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionRulesCompositionComponentDtoEvidenceEnum,
                    ),
                  )
                  as InstitutionRulesCompositionComponentDtoEvidenceEnum;
          result.evidence = valueDes;
          break;
        case r'satisfying_terms':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.satisfyingTerms.replace(valueDes);
          break;
        case r'minimum_score':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.minimumScore = valueDes;
          break;
        case r'maximum_score':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.maximumScore = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionRulesCompositionComponentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionRulesCompositionComponentDtoBuilder();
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

class InstitutionRulesCompositionComponentDtoEvidenceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'theory')
  static const InstitutionRulesCompositionComponentDtoEvidenceEnum theory =
      _$institutionRulesCompositionComponentDtoEvidenceEnum_theory;
  @BuiltValueEnumConst(wireName: r'practical')
  static const InstitutionRulesCompositionComponentDtoEvidenceEnum practical =
      _$institutionRulesCompositionComponentDtoEvidenceEnum_practical;

  static Serializer<InstitutionRulesCompositionComponentDtoEvidenceEnum>
  get serializer =>
      _$institutionRulesCompositionComponentDtoEvidenceEnumSerializer;

  const InstitutionRulesCompositionComponentDtoEvidenceEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionRulesCompositionComponentDtoEvidenceEnum>
  get values => _$institutionRulesCompositionComponentDtoEvidenceEnumValues;
  static InstitutionRulesCompositionComponentDtoEvidenceEnum valueOf(
    String name,
  ) => _$institutionRulesCompositionComponentDtoEvidenceEnumValueOf(name);
}
