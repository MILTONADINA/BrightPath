//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_result_appeal_resolve_dto.g.dart';

/// PlacementResultAppealResolveDto
///
/// Properties:
/// * [intentId]
/// * [baseResultVersion] - The appealed (latest) result version number; a stale value is refused with WORKFLOW.VERSION.STALE
/// * [decision]
/// * [outcomeKind] - Required when decision is varied and must differ from the appealed result; varying to completed requires the approved assessment rule to be met
/// * [reason]
@BuiltValue()
abstract class PlacementResultAppealResolveDto
    implements
        Built<
          PlacementResultAppealResolveDto,
          PlacementResultAppealResolveDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The appealed (latest) result version number; a stale value is refused with WORKFLOW.VERSION.STALE
  @BuiltValueField(wireName: r'base_result_version')
  num get baseResultVersion;

  @BuiltValueField(wireName: r'decision')
  PlacementResultAppealResolveDtoDecisionEnum get decision;
  // enum decisionEnum {  upheld,  varied,  };

  /// Required when decision is varied and must differ from the appealed result; varying to completed requires the approved assessment rule to be met
  @BuiltValueField(wireName: r'outcome_kind')
  PlacementResultAppealResolveDtoOutcomeKindEnum? get outcomeKind;
  // enum outcomeKindEnum {  completed,  incomplete,  suspended,  terminated,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  PlacementResultAppealResolveDto._();

  factory PlacementResultAppealResolveDto([
    void updates(PlacementResultAppealResolveDtoBuilder b),
  ]) = _$PlacementResultAppealResolveDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementResultAppealResolveDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementResultAppealResolveDto> get serializer =>
      _$PlacementResultAppealResolveDtoSerializer();
}

class _$PlacementResultAppealResolveDtoSerializer
    implements PrimitiveSerializer<PlacementResultAppealResolveDto> {
  @override
  final Iterable<Type> types = const [
    PlacementResultAppealResolveDto,
    _$PlacementResultAppealResolveDto,
  ];

  @override
  final String wireName = r'PlacementResultAppealResolveDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementResultAppealResolveDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_result_version';
    yield serializers.serialize(
      object.baseResultVersion,
      specifiedType: const FullType(num),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(
        PlacementResultAppealResolveDtoDecisionEnum,
      ),
    );
    if (object.outcomeKind != null) {
      yield r'outcome_kind';
      yield serializers.serialize(
        object.outcomeKind,
        specifiedType: const FullType.nullable(
          PlacementResultAppealResolveDtoOutcomeKindEnum,
        ),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementResultAppealResolveDto object, {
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
    required PlacementResultAppealResolveDtoBuilder result,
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
        case r'base_result_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseResultVersion = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlacementResultAppealResolveDtoDecisionEnum,
                    ),
                  )
                  as PlacementResultAppealResolveDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'outcome_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      PlacementResultAppealResolveDtoOutcomeKindEnum,
                    ),
                  )
                  as PlacementResultAppealResolveDtoOutcomeKindEnum?;
          if (valueDes == null) continue;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementResultAppealResolveDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementResultAppealResolveDtoBuilder();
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

class PlacementResultAppealResolveDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'upheld')
  static const PlacementResultAppealResolveDtoDecisionEnum upheld =
      _$placementResultAppealResolveDtoDecisionEnum_upheld;
  @BuiltValueEnumConst(wireName: r'varied')
  static const PlacementResultAppealResolveDtoDecisionEnum varied =
      _$placementResultAppealResolveDtoDecisionEnum_varied;

  static Serializer<PlacementResultAppealResolveDtoDecisionEnum>
  get serializer => _$placementResultAppealResolveDtoDecisionEnumSerializer;

  const PlacementResultAppealResolveDtoDecisionEnum._(String name)
    : super(name);

  static BuiltSet<PlacementResultAppealResolveDtoDecisionEnum> get values =>
      _$placementResultAppealResolveDtoDecisionEnumValues;
  static PlacementResultAppealResolveDtoDecisionEnum valueOf(String name) =>
      _$placementResultAppealResolveDtoDecisionEnumValueOf(name);
}

class PlacementResultAppealResolveDtoOutcomeKindEnum extends EnumClass {
  /// Required when decision is varied and must differ from the appealed result; varying to completed requires the approved assessment rule to be met
  @BuiltValueEnumConst(wireName: r'completed')
  static const PlacementResultAppealResolveDtoOutcomeKindEnum completed =
      _$placementResultAppealResolveDtoOutcomeKindEnum_completed;

  /// Required when decision is varied and must differ from the appealed result; varying to completed requires the approved assessment rule to be met
  @BuiltValueEnumConst(wireName: r'incomplete')
  static const PlacementResultAppealResolveDtoOutcomeKindEnum incomplete =
      _$placementResultAppealResolveDtoOutcomeKindEnum_incomplete;

  /// Required when decision is varied and must differ from the appealed result; varying to completed requires the approved assessment rule to be met
  @BuiltValueEnumConst(wireName: r'suspended')
  static const PlacementResultAppealResolveDtoOutcomeKindEnum suspended =
      _$placementResultAppealResolveDtoOutcomeKindEnum_suspended;

  /// Required when decision is varied and must differ from the appealed result; varying to completed requires the approved assessment rule to be met
  @BuiltValueEnumConst(wireName: r'terminated')
  static const PlacementResultAppealResolveDtoOutcomeKindEnum terminated =
      _$placementResultAppealResolveDtoOutcomeKindEnum_terminated;

  static Serializer<PlacementResultAppealResolveDtoOutcomeKindEnum>
  get serializer => _$placementResultAppealResolveDtoOutcomeKindEnumSerializer;

  const PlacementResultAppealResolveDtoOutcomeKindEnum._(String name)
    : super(name);

  static BuiltSet<PlacementResultAppealResolveDtoOutcomeKindEnum> get values =>
      _$placementResultAppealResolveDtoOutcomeKindEnumValues;
  static PlacementResultAppealResolveDtoOutcomeKindEnum valueOf(String name) =>
      _$placementResultAppealResolveDtoOutcomeKindEnumValueOf(name);
}
