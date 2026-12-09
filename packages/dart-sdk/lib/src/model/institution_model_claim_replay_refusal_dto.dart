//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_claim_replay_refusal_dto.g.dart';

/// InstitutionModelClaimReplayRefusalDto
///
/// Properties:
/// * [claimId]
/// * [refusal]
/// * [sourceClass]
@BuiltValue()
abstract class InstitutionModelClaimReplayRefusalDto
    implements
        Built<
          InstitutionModelClaimReplayRefusalDto,
          InstitutionModelClaimReplayRefusalDtoBuilder
        > {
  @BuiltValueField(wireName: r'claim_id')
  String get claimId;

  @BuiltValueField(wireName: r'refusal')
  InstitutionModelClaimReplayRefusalDtoRefusalEnum get refusal;
  // enum refusalEnum {  source_trace_missing,  sketch_cannot_be_promoted,  example_is_not_authority,  matrix_evidence_required,  };

  @BuiltValueField(wireName: r'source_class')
  InstitutionModelClaimReplayRefusalDtoSourceClassEnum get sourceClass;
  // enum sourceClassEnum {  sketch,  candidate,  normative,  example,  };

  InstitutionModelClaimReplayRefusalDto._();

  factory InstitutionModelClaimReplayRefusalDto([
    void updates(InstitutionModelClaimReplayRefusalDtoBuilder b),
  ]) = _$InstitutionModelClaimReplayRefusalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelClaimReplayRefusalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelClaimReplayRefusalDto> get serializer =>
      _$InstitutionModelClaimReplayRefusalDtoSerializer();
}

class _$InstitutionModelClaimReplayRefusalDtoSerializer
    implements PrimitiveSerializer<InstitutionModelClaimReplayRefusalDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelClaimReplayRefusalDto,
    _$InstitutionModelClaimReplayRefusalDto,
  ];

  @override
  final String wireName = r'InstitutionModelClaimReplayRefusalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelClaimReplayRefusalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'claim_id';
    yield serializers.serialize(
      object.claimId,
      specifiedType: const FullType(String),
    );
    yield r'refusal';
    yield serializers.serialize(
      object.refusal,
      specifiedType: const FullType(
        InstitutionModelClaimReplayRefusalDtoRefusalEnum,
      ),
    );
    yield r'source_class';
    yield serializers.serialize(
      object.sourceClass,
      specifiedType: const FullType(
        InstitutionModelClaimReplayRefusalDtoSourceClassEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelClaimReplayRefusalDto object, {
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
    required InstitutionModelClaimReplayRefusalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'claim_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.claimId = valueDes;
          break;
        case r'refusal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelClaimReplayRefusalDtoRefusalEnum,
                    ),
                  )
                  as InstitutionModelClaimReplayRefusalDtoRefusalEnum;
          result.refusal = valueDes;
          break;
        case r'source_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelClaimReplayRefusalDtoSourceClassEnum,
                    ),
                  )
                  as InstitutionModelClaimReplayRefusalDtoSourceClassEnum;
          result.sourceClass = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelClaimReplayRefusalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelClaimReplayRefusalDtoBuilder();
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

class InstitutionModelClaimReplayRefusalDtoRefusalEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'source_trace_missing')
  static const InstitutionModelClaimReplayRefusalDtoRefusalEnum
  sourceTraceMissing =
      _$institutionModelClaimReplayRefusalDtoRefusalEnum_sourceTraceMissing;
  @BuiltValueEnumConst(wireName: r'sketch_cannot_be_promoted')
  static const InstitutionModelClaimReplayRefusalDtoRefusalEnum
  sketchCannotBePromoted =
      _$institutionModelClaimReplayRefusalDtoRefusalEnum_sketchCannotBePromoted;
  @BuiltValueEnumConst(wireName: r'example_is_not_authority')
  static const InstitutionModelClaimReplayRefusalDtoRefusalEnum
  exampleIsNotAuthority =
      _$institutionModelClaimReplayRefusalDtoRefusalEnum_exampleIsNotAuthority;
  @BuiltValueEnumConst(wireName: r'matrix_evidence_required')
  static const InstitutionModelClaimReplayRefusalDtoRefusalEnum
  matrixEvidenceRequired =
      _$institutionModelClaimReplayRefusalDtoRefusalEnum_matrixEvidenceRequired;

  static Serializer<InstitutionModelClaimReplayRefusalDtoRefusalEnum>
  get serializer =>
      _$institutionModelClaimReplayRefusalDtoRefusalEnumSerializer;

  const InstitutionModelClaimReplayRefusalDtoRefusalEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelClaimReplayRefusalDtoRefusalEnum>
  get values => _$institutionModelClaimReplayRefusalDtoRefusalEnumValues;
  static InstitutionModelClaimReplayRefusalDtoRefusalEnum valueOf(
    String name,
  ) => _$institutionModelClaimReplayRefusalDtoRefusalEnumValueOf(name);
}

class InstitutionModelClaimReplayRefusalDtoSourceClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sketch')
  static const InstitutionModelClaimReplayRefusalDtoSourceClassEnum sketch =
      _$institutionModelClaimReplayRefusalDtoSourceClassEnum_sketch;
  @BuiltValueEnumConst(wireName: r'candidate')
  static const InstitutionModelClaimReplayRefusalDtoSourceClassEnum candidate =
      _$institutionModelClaimReplayRefusalDtoSourceClassEnum_candidate;
  @BuiltValueEnumConst(wireName: r'normative')
  static const InstitutionModelClaimReplayRefusalDtoSourceClassEnum normative =
      _$institutionModelClaimReplayRefusalDtoSourceClassEnum_normative;
  @BuiltValueEnumConst(wireName: r'example')
  static const InstitutionModelClaimReplayRefusalDtoSourceClassEnum example =
      _$institutionModelClaimReplayRefusalDtoSourceClassEnum_example;

  static Serializer<InstitutionModelClaimReplayRefusalDtoSourceClassEnum>
  get serializer =>
      _$institutionModelClaimReplayRefusalDtoSourceClassEnumSerializer;

  const InstitutionModelClaimReplayRefusalDtoSourceClassEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelClaimReplayRefusalDtoSourceClassEnum>
  get values => _$institutionModelClaimReplayRefusalDtoSourceClassEnumValues;
  static InstitutionModelClaimReplayRefusalDtoSourceClassEnum valueOf(
    String name,
  ) => _$institutionModelClaimReplayRefusalDtoSourceClassEnumValueOf(name);
}
