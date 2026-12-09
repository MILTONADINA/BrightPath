//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_service_contribution_complete_dto.g.dart';

/// AlumniServiceContributionCompleteDto
///
/// Properties:
/// * [intentId] - Logical mutation id (replay returns the committed fact)
/// * [organizationId] - Leaf school (ADR-006) of the contribution
/// * [evidenceRef] - Independent evidence reference for the outcome
/// * [outcome]
@BuiltValue()
abstract class AlumniServiceContributionCompleteDto
    implements
        Built<
          AlumniServiceContributionCompleteDto,
          AlumniServiceContributionCompleteDtoBuilder
        > {
  /// Logical mutation id (replay returns the committed fact)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school (ADR-006) of the contribution
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Independent evidence reference for the outcome
  @BuiltValueField(wireName: r'evidence_ref')
  String get evidenceRef;

  @BuiltValueField(wireName: r'outcome')
  AlumniServiceContributionCompleteDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  PERFORMED,  MISSED,  UNPROVED,  };

  AlumniServiceContributionCompleteDto._();

  factory AlumniServiceContributionCompleteDto([
    void updates(AlumniServiceContributionCompleteDtoBuilder b),
  ]) = _$AlumniServiceContributionCompleteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniServiceContributionCompleteDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniServiceContributionCompleteDto> get serializer =>
      _$AlumniServiceContributionCompleteDtoSerializer();
}

class _$AlumniServiceContributionCompleteDtoSerializer
    implements PrimitiveSerializer<AlumniServiceContributionCompleteDto> {
  @override
  final Iterable<Type> types = const [
    AlumniServiceContributionCompleteDto,
    _$AlumniServiceContributionCompleteDto,
  ];

  @override
  final String wireName = r'AlumniServiceContributionCompleteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniServiceContributionCompleteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'evidence_ref';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        AlumniServiceContributionCompleteDtoOutcomeEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniServiceContributionCompleteDto object, {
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
    required AlumniServiceContributionCompleteDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniServiceContributionCompleteDtoOutcomeEnum,
                    ),
                  )
                  as AlumniServiceContributionCompleteDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniServiceContributionCompleteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniServiceContributionCompleteDtoBuilder();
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

class AlumniServiceContributionCompleteDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PERFORMED')
  static const AlumniServiceContributionCompleteDtoOutcomeEnum PERFORMED =
      _$alumniServiceContributionCompleteDtoOutcomeEnum_PERFORMED;
  @BuiltValueEnumConst(wireName: r'MISSED')
  static const AlumniServiceContributionCompleteDtoOutcomeEnum MISSED =
      _$alumniServiceContributionCompleteDtoOutcomeEnum_MISSED;
  @BuiltValueEnumConst(wireName: r'UNPROVED')
  static const AlumniServiceContributionCompleteDtoOutcomeEnum UNPROVED =
      _$alumniServiceContributionCompleteDtoOutcomeEnum_UNPROVED;

  static Serializer<AlumniServiceContributionCompleteDtoOutcomeEnum>
  get serializer => _$alumniServiceContributionCompleteDtoOutcomeEnumSerializer;

  const AlumniServiceContributionCompleteDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<AlumniServiceContributionCompleteDtoOutcomeEnum> get values =>
      _$alumniServiceContributionCompleteDtoOutcomeEnumValues;
  static AlumniServiceContributionCompleteDtoOutcomeEnum valueOf(String name) =>
      _$alumniServiceContributionCompleteDtoOutcomeEnumValueOf(name);
}
