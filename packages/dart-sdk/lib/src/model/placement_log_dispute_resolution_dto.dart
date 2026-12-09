//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_log_dispute_resolution_dto.g.dart';

/// PlacementLogDisputeResolutionDto
///
/// Properties:
/// * [intentId]
/// * [outcome] - upheld keeps the entry version unattestable (it must be corrected); dismissed releases the hold
/// * [reason]
@BuiltValue()
abstract class PlacementLogDisputeResolutionDto
    implements
        Built<
          PlacementLogDisputeResolutionDto,
          PlacementLogDisputeResolutionDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// upheld keeps the entry version unattestable (it must be corrected); dismissed releases the hold
  @BuiltValueField(wireName: r'outcome')
  PlacementLogDisputeResolutionDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  upheld,  dismissed,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  PlacementLogDisputeResolutionDto._();

  factory PlacementLogDisputeResolutionDto([
    void updates(PlacementLogDisputeResolutionDtoBuilder b),
  ]) = _$PlacementLogDisputeResolutionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementLogDisputeResolutionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementLogDisputeResolutionDto> get serializer =>
      _$PlacementLogDisputeResolutionDtoSerializer();
}

class _$PlacementLogDisputeResolutionDtoSerializer
    implements PrimitiveSerializer<PlacementLogDisputeResolutionDto> {
  @override
  final Iterable<Type> types = const [
    PlacementLogDisputeResolutionDto,
    _$PlacementLogDisputeResolutionDto,
  ];

  @override
  final String wireName = r'PlacementLogDisputeResolutionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementLogDisputeResolutionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        PlacementLogDisputeResolutionDtoOutcomeEnum,
      ),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementLogDisputeResolutionDto object, {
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
    required PlacementLogDisputeResolutionDtoBuilder result,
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
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlacementLogDisputeResolutionDtoOutcomeEnum,
                    ),
                  )
                  as PlacementLogDisputeResolutionDtoOutcomeEnum;
          result.outcome = valueDes;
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
  PlacementLogDisputeResolutionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementLogDisputeResolutionDtoBuilder();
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

class PlacementLogDisputeResolutionDtoOutcomeEnum extends EnumClass {
  /// upheld keeps the entry version unattestable (it must be corrected); dismissed releases the hold
  @BuiltValueEnumConst(wireName: r'upheld')
  static const PlacementLogDisputeResolutionDtoOutcomeEnum upheld =
      _$placementLogDisputeResolutionDtoOutcomeEnum_upheld;

  /// upheld keeps the entry version unattestable (it must be corrected); dismissed releases the hold
  @BuiltValueEnumConst(wireName: r'dismissed')
  static const PlacementLogDisputeResolutionDtoOutcomeEnum dismissed =
      _$placementLogDisputeResolutionDtoOutcomeEnum_dismissed;

  static Serializer<PlacementLogDisputeResolutionDtoOutcomeEnum>
  get serializer => _$placementLogDisputeResolutionDtoOutcomeEnumSerializer;

  const PlacementLogDisputeResolutionDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<PlacementLogDisputeResolutionDtoOutcomeEnum> get values =>
      _$placementLogDisputeResolutionDtoOutcomeEnumValues;
  static PlacementLogDisputeResolutionDtoOutcomeEnum valueOf(String name) =>
      _$placementLogDisputeResolutionDtoOutcomeEnumValueOf(name);
}
