//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_placement_supervisor_evidence_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_supervisor_entry_dto.g.dart';

/// TvetPlacementSupervisorEntryDto
///
/// Properties:
/// * [id]
/// * [entryVersion]
/// * [entryDate]
/// * [weekNumber]
/// * [hoursWorked]
/// * [activitiesDescription]
/// * [skillsLearned]
/// * [countedSupervisorAttestations] - Supervisor attestations bound to this exact version by a supervisor whose assignment covered the signing time
/// * [uncountedSupervisorAttestations] - Supervisor attestations on this version that do not count (signer authority not in force at signing time)
/// * [learnerAttested]
/// * [verification]
/// * [evidence]
@BuiltValue()
abstract class TvetPlacementSupervisorEntryDto
    implements
        Built<
          TvetPlacementSupervisorEntryDto,
          TvetPlacementSupervisorEntryDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'entry_version')
  num get entryVersion;

  @BuiltValueField(wireName: r'entry_date')
  Date get entryDate;

  @BuiltValueField(wireName: r'week_number')
  num? get weekNumber;

  @BuiltValueField(wireName: r'hours_worked')
  num? get hoursWorked;

  @BuiltValueField(wireName: r'activities_description')
  String get activitiesDescription;

  @BuiltValueField(wireName: r'skills_learned')
  String? get skillsLearned;

  /// Supervisor attestations bound to this exact version by a supervisor whose assignment covered the signing time
  @BuiltValueField(wireName: r'counted_supervisor_attestations')
  num get countedSupervisorAttestations;

  /// Supervisor attestations on this version that do not count (signer authority not in force at signing time)
  @BuiltValueField(wireName: r'uncounted_supervisor_attestations')
  num get uncountedSupervisorAttestations;

  @BuiltValueField(wireName: r'learner_attested')
  bool get learnerAttested;

  @BuiltValueField(wireName: r'verification')
  TvetPlacementSupervisorEntryDtoVerificationEnum get verification;
  // enum verificationEnum {  unverified_claim,  attested,  };

  @BuiltValueField(wireName: r'evidence')
  BuiltList<TvetPlacementSupervisorEvidenceDto> get evidence;

  TvetPlacementSupervisorEntryDto._();

  factory TvetPlacementSupervisorEntryDto([
    void updates(TvetPlacementSupervisorEntryDtoBuilder b),
  ]) = _$TvetPlacementSupervisorEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementSupervisorEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementSupervisorEntryDto> get serializer =>
      _$TvetPlacementSupervisorEntryDtoSerializer();
}

class _$TvetPlacementSupervisorEntryDtoSerializer
    implements PrimitiveSerializer<TvetPlacementSupervisorEntryDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementSupervisorEntryDto,
    _$TvetPlacementSupervisorEntryDto,
  ];

  @override
  final String wireName = r'TvetPlacementSupervisorEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementSupervisorEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'entry_version';
    yield serializers.serialize(
      object.entryVersion,
      specifiedType: const FullType(num),
    );
    yield r'entry_date';
    yield serializers.serialize(
      object.entryDate,
      specifiedType: const FullType(Date),
    );
    yield r'week_number';
    yield object.weekNumber == null
        ? null
        : serializers.serialize(
            object.weekNumber,
            specifiedType: const FullType.nullable(num),
          );
    yield r'hours_worked';
    yield object.hoursWorked == null
        ? null
        : serializers.serialize(
            object.hoursWorked,
            specifiedType: const FullType.nullable(num),
          );
    yield r'activities_description';
    yield serializers.serialize(
      object.activitiesDescription,
      specifiedType: const FullType(String),
    );
    yield r'skills_learned';
    yield object.skillsLearned == null
        ? null
        : serializers.serialize(
            object.skillsLearned,
            specifiedType: const FullType.nullable(String),
          );
    yield r'counted_supervisor_attestations';
    yield serializers.serialize(
      object.countedSupervisorAttestations,
      specifiedType: const FullType(num),
    );
    yield r'uncounted_supervisor_attestations';
    yield serializers.serialize(
      object.uncountedSupervisorAttestations,
      specifiedType: const FullType(num),
    );
    yield r'learner_attested';
    yield serializers.serialize(
      object.learnerAttested,
      specifiedType: const FullType(bool),
    );
    yield r'verification';
    yield serializers.serialize(
      object.verification,
      specifiedType: const FullType(
        TvetPlacementSupervisorEntryDtoVerificationEnum,
      ),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(BuiltList, [
        FullType(TvetPlacementSupervisorEvidenceDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementSupervisorEntryDto object, {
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
    required TvetPlacementSupervisorEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'entry_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.entryVersion = valueDes;
          break;
        case r'entry_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.entryDate = valueDes;
          break;
        case r'week_number':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.weekNumber = valueDes;
          break;
        case r'hours_worked':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.hoursWorked = valueDes;
          break;
        case r'activities_description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.activitiesDescription = valueDes;
          break;
        case r'skills_learned':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.skillsLearned = valueDes;
          break;
        case r'counted_supervisor_attestations':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.countedSupervisorAttestations = valueDes;
          break;
        case r'uncounted_supervisor_attestations':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.uncountedSupervisorAttestations = valueDes;
          break;
        case r'learner_attested':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.learnerAttested = valueDes;
          break;
        case r'verification':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetPlacementSupervisorEntryDtoVerificationEnum,
                    ),
                  )
                  as TvetPlacementSupervisorEntryDtoVerificationEnum;
          result.verification = valueDes;
          break;
        case r'evidence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TvetPlacementSupervisorEvidenceDto),
                    ]),
                  )
                  as BuiltList<TvetPlacementSupervisorEvidenceDto>;
          result.evidence.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementSupervisorEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementSupervisorEntryDtoBuilder();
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

class TvetPlacementSupervisorEntryDtoVerificationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'unverified_claim')
  static const TvetPlacementSupervisorEntryDtoVerificationEnum unverifiedClaim =
      _$tvetPlacementSupervisorEntryDtoVerificationEnum_unverifiedClaim;
  @BuiltValueEnumConst(wireName: r'attested')
  static const TvetPlacementSupervisorEntryDtoVerificationEnum attested =
      _$tvetPlacementSupervisorEntryDtoVerificationEnum_attested;

  static Serializer<TvetPlacementSupervisorEntryDtoVerificationEnum>
  get serializer => _$tvetPlacementSupervisorEntryDtoVerificationEnumSerializer;

  const TvetPlacementSupervisorEntryDtoVerificationEnum._(String name)
    : super(name);

  static BuiltSet<TvetPlacementSupervisorEntryDtoVerificationEnum> get values =>
      _$tvetPlacementSupervisorEntryDtoVerificationEnumValues;
  static TvetPlacementSupervisorEntryDtoVerificationEnum valueOf(String name) =>
      _$tvetPlacementSupervisorEntryDtoVerificationEnumValueOf(name);
}
