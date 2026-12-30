//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'control_cohort_change_response_dto.g.dart';

/// ControlCohortChangeResponseDto
///
/// Properties:
/// * [outcome]
/// * [effectId]
/// * [generation]
/// * [revision]
/// * [classification]
/// * [evidenceDigest]
@BuiltValue()
abstract class ControlCohortChangeResponseDto
    implements
        Built<ControlCohortChangeResponseDto,
            ControlCohortChangeResponseDtoBuilder> {
  @BuiltValueField(wireName: r'outcome')
  ControlCohortChangeResponseDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  COMMITTED,  REPLAYED,  INDETERMINATE,  };

  @BuiltValueField(wireName: r'effect_id')
  String? get effectId;

  @BuiltValueField(wireName: r'generation')
  num? get generation;

  @BuiltValueField(wireName: r'revision')
  num? get revision;

  @BuiltValueField(wireName: r'classification')
  String? get classification;

  @BuiltValueField(wireName: r'evidence_digest')
  String? get evidenceDigest;

  ControlCohortChangeResponseDto._();

  factory ControlCohortChangeResponseDto(
          [void updates(ControlCohortChangeResponseDtoBuilder b)]) =
      _$ControlCohortChangeResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ControlCohortChangeResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ControlCohortChangeResponseDto> get serializer =>
      _$ControlCohortChangeResponseDtoSerializer();
}

class _$ControlCohortChangeResponseDtoSerializer
    implements PrimitiveSerializer<ControlCohortChangeResponseDto> {
  @override
  final Iterable<Type> types = const [
    ControlCohortChangeResponseDto,
    _$ControlCohortChangeResponseDto
  ];

  @override
  final String wireName = r'ControlCohortChangeResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ControlCohortChangeResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(ControlCohortChangeResponseDtoOutcomeEnum),
    );
    if (object.effectId != null) {
      yield r'effect_id';
      yield serializers.serialize(
        object.effectId,
        specifiedType: const FullType(String),
      );
    }
    if (object.generation != null) {
      yield r'generation';
      yield serializers.serialize(
        object.generation,
        specifiedType: const FullType(num),
      );
    }
    if (object.revision != null) {
      yield r'revision';
      yield serializers.serialize(
        object.revision,
        specifiedType: const FullType(num),
      );
    }
    if (object.classification != null) {
      yield r'classification';
      yield serializers.serialize(
        object.classification,
        specifiedType: const FullType(String),
      );
    }
    if (object.evidenceDigest != null) {
      yield r'evidence_digest';
      yield serializers.serialize(
        object.evidenceDigest,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ControlCohortChangeResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ControlCohortChangeResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(ControlCohortChangeResponseDtoOutcomeEnum),
          ) as ControlCohortChangeResponseDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'effect_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectId = valueDes;
          break;
        case r'generation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.generation = valueDes;
          break;
        case r'revision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.revision = valueDes;
          break;
        case r'classification':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.classification = valueDes;
          break;
        case r'evidence_digest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ControlCohortChangeResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ControlCohortChangeResponseDtoBuilder();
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

class ControlCohortChangeResponseDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COMMITTED')
  static const ControlCohortChangeResponseDtoOutcomeEnum COMMITTED =
      _$controlCohortChangeResponseDtoOutcomeEnum_COMMITTED;
  @BuiltValueEnumConst(wireName: r'REPLAYED')
  static const ControlCohortChangeResponseDtoOutcomeEnum REPLAYED =
      _$controlCohortChangeResponseDtoOutcomeEnum_REPLAYED;
  @BuiltValueEnumConst(wireName: r'INDETERMINATE')
  static const ControlCohortChangeResponseDtoOutcomeEnum INDETERMINATE =
      _$controlCohortChangeResponseDtoOutcomeEnum_INDETERMINATE;

  static Serializer<ControlCohortChangeResponseDtoOutcomeEnum> get serializer =>
      _$controlCohortChangeResponseDtoOutcomeEnumSerializer;

  const ControlCohortChangeResponseDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<ControlCohortChangeResponseDtoOutcomeEnum> get values =>
      _$controlCohortChangeResponseDtoOutcomeEnumValues;
  static ControlCohortChangeResponseDtoOutcomeEnum valueOf(String name) =>
      _$controlCohortChangeResponseDtoOutcomeEnumValueOf(name);
}
