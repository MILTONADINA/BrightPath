//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/placement_outcome_evidence_ref_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_outcome_dto.g.dart';

/// PlacementOutcomeDto
///
/// Properties:
/// * [intentId]
/// * [baseVersion] - The placement version the decider read; a stale value is refused with WORKFLOW.VERSION.STALE
/// * [outcomeKind] - completed is only accepted when the approved assessment schema rule is met; no date ever implies it
/// * [reason]
/// * [evidenceRefs] - Log entries or assessment components of this placement the decision rests on; required for completed
@BuiltValue()
abstract class PlacementOutcomeDto
    implements Built<PlacementOutcomeDto, PlacementOutcomeDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The placement version the decider read; a stale value is refused with WORKFLOW.VERSION.STALE
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// completed is only accepted when the approved assessment schema rule is met; no date ever implies it
  @BuiltValueField(wireName: r'outcome_kind')
  PlacementOutcomeDtoOutcomeKindEnum get outcomeKind;
  // enum outcomeKindEnum {  completed,  incomplete,  suspended,  terminated,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Log entries or assessment components of this placement the decision rests on; required for completed
  @BuiltValueField(wireName: r'evidence_refs')
  BuiltList<PlacementOutcomeEvidenceRefDto> get evidenceRefs;

  PlacementOutcomeDto._();

  factory PlacementOutcomeDto([void updates(PlacementOutcomeDtoBuilder b)]) =
      _$PlacementOutcomeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementOutcomeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementOutcomeDto> get serializer =>
      _$PlacementOutcomeDtoSerializer();
}

class _$PlacementOutcomeDtoSerializer
    implements PrimitiveSerializer<PlacementOutcomeDto> {
  @override
  final Iterable<Type> types = const [
    PlacementOutcomeDto,
    _$PlacementOutcomeDto,
  ];

  @override
  final String wireName = r'PlacementOutcomeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementOutcomeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'outcome_kind';
    yield serializers.serialize(
      object.outcomeKind,
      specifiedType: const FullType(PlacementOutcomeDtoOutcomeKindEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidence_refs';
    yield serializers.serialize(
      object.evidenceRefs,
      specifiedType: const FullType(BuiltList, [
        FullType(PlacementOutcomeEvidenceRefDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementOutcomeDto object, {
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
    required PlacementOutcomeDtoBuilder result,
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
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'outcome_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlacementOutcomeDtoOutcomeKindEnum,
                    ),
                  )
                  as PlacementOutcomeDtoOutcomeKindEnum;
          result.outcomeKind = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'evidence_refs':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PlacementOutcomeEvidenceRefDto),
                    ]),
                  )
                  as BuiltList<PlacementOutcomeEvidenceRefDto>;
          result.evidenceRefs.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementOutcomeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementOutcomeDtoBuilder();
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

class PlacementOutcomeDtoOutcomeKindEnum extends EnumClass {
  /// completed is only accepted when the approved assessment schema rule is met; no date ever implies it
  @BuiltValueEnumConst(wireName: r'completed')
  static const PlacementOutcomeDtoOutcomeKindEnum completed =
      _$placementOutcomeDtoOutcomeKindEnum_completed;

  /// completed is only accepted when the approved assessment schema rule is met; no date ever implies it
  @BuiltValueEnumConst(wireName: r'incomplete')
  static const PlacementOutcomeDtoOutcomeKindEnum incomplete =
      _$placementOutcomeDtoOutcomeKindEnum_incomplete;

  /// completed is only accepted when the approved assessment schema rule is met; no date ever implies it
  @BuiltValueEnumConst(wireName: r'suspended')
  static const PlacementOutcomeDtoOutcomeKindEnum suspended =
      _$placementOutcomeDtoOutcomeKindEnum_suspended;

  /// completed is only accepted when the approved assessment schema rule is met; no date ever implies it
  @BuiltValueEnumConst(wireName: r'terminated')
  static const PlacementOutcomeDtoOutcomeKindEnum terminated =
      _$placementOutcomeDtoOutcomeKindEnum_terminated;

  static Serializer<PlacementOutcomeDtoOutcomeKindEnum> get serializer =>
      _$placementOutcomeDtoOutcomeKindEnumSerializer;

  const PlacementOutcomeDtoOutcomeKindEnum._(String name) : super(name);

  static BuiltSet<PlacementOutcomeDtoOutcomeKindEnum> get values =>
      _$placementOutcomeDtoOutcomeKindEnumValues;
  static PlacementOutcomeDtoOutcomeKindEnum valueOf(String name) =>
      _$placementOutcomeDtoOutcomeKindEnumValueOf(name);
}
