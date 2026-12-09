//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_conduct_policy_version_dto.g.dart';

/// CreateConductPolicyVersionDto
///
/// Properties:
/// * [organizationId] - School (organization) the policy governs
/// * [jurisdiction] - Competent jurisdiction
/// * [effectiveFrom] - Instant this version takes effect
/// * [effectiveUntil] - Instant this version expires
/// * [proofStandard] - Approved proof standard for allegation decisions
/// * [appealWindowDays] - Appeal window in days
/// * [aggregateMinCellSize] - Minimum aggregate cell size; no default, aggregates refuse until configured
/// * [allowedOutcomeTypes] - Sanction types the school policy permits; no default, sanctions refuse until configured
@BuiltValue()
abstract class CreateConductPolicyVersionDto
    implements
        Built<
          CreateConductPolicyVersionDto,
          CreateConductPolicyVersionDtoBuilder
        > {
  /// School (organization) the policy governs
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Competent jurisdiction
  @BuiltValueField(wireName: r'jurisdiction')
  String get jurisdiction;

  /// Instant this version takes effect
  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  /// Instant this version expires
  @BuiltValueField(wireName: r'effective_until')
  DateTime? get effectiveUntil;

  /// Approved proof standard for allegation decisions
  @BuiltValueField(wireName: r'proof_standard')
  String? get proofStandard;

  /// Appeal window in days
  @BuiltValueField(wireName: r'appeal_window_days')
  num? get appealWindowDays;

  /// Minimum aggregate cell size; no default, aggregates refuse until configured
  @BuiltValueField(wireName: r'aggregate_min_cell_size')
  num? get aggregateMinCellSize;

  /// Sanction types the school policy permits; no default, sanctions refuse until configured
  @BuiltValueField(wireName: r'allowed_outcome_types')
  BuiltList<String>? get allowedOutcomeTypes;

  CreateConductPolicyVersionDto._();

  factory CreateConductPolicyVersionDto([
    void updates(CreateConductPolicyVersionDtoBuilder b),
  ]) = _$CreateConductPolicyVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateConductPolicyVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateConductPolicyVersionDto> get serializer =>
      _$CreateConductPolicyVersionDtoSerializer();
}

class _$CreateConductPolicyVersionDtoSerializer
    implements PrimitiveSerializer<CreateConductPolicyVersionDto> {
  @override
  final Iterable<Type> types = const [
    CreateConductPolicyVersionDto,
    _$CreateConductPolicyVersionDto,
  ];

  @override
  final String wireName = r'CreateConductPolicyVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateConductPolicyVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'jurisdiction';
    yield serializers.serialize(
      object.jurisdiction,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    if (object.effectiveUntil != null) {
      yield r'effective_until';
      yield serializers.serialize(
        object.effectiveUntil,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.proofStandard != null) {
      yield r'proof_standard';
      yield serializers.serialize(
        object.proofStandard,
        specifiedType: const FullType(String),
      );
    }
    if (object.appealWindowDays != null) {
      yield r'appeal_window_days';
      yield serializers.serialize(
        object.appealWindowDays,
        specifiedType: const FullType(num),
      );
    }
    if (object.aggregateMinCellSize != null) {
      yield r'aggregate_min_cell_size';
      yield serializers.serialize(
        object.aggregateMinCellSize,
        specifiedType: const FullType(num),
      );
    }
    if (object.allowedOutcomeTypes != null) {
      yield r'allowed_outcome_types';
      yield serializers.serialize(
        object.allowedOutcomeTypes,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateConductPolicyVersionDto object, {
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
    required CreateConductPolicyVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'jurisdiction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jurisdiction = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_until':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveUntil = valueDes;
          break;
        case r'proof_standard':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.proofStandard = valueDes;
          break;
        case r'appeal_window_days':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.appealWindowDays = valueDes;
          break;
        case r'aggregate_min_cell_size':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.aggregateMinCellSize = valueDes;
          break;
        case r'allowed_outcome_types':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.allowedOutcomeTypes.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateConductPolicyVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateConductPolicyVersionDtoBuilder();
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
