//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_case_route_dto.g.dart';

/// PlacementCaseRouteDto
///
/// Properties:
/// * [intentId]
/// * [baseCaseVersion] - The case version the decider read; a stale value is refused with WORKFLOW.VERSION.STALE
/// * [route] - The human-chosen recovery route; it must be one of the case kind's catalogue routes
/// * [reason]
/// * [outcomeId] - explicit_incomplete only: the recorded incomplete or terminated FR-012 outcome of this placement
/// * [close] - review only: close the case with this review. An unsafe_placement case closes only through explicit_incomplete.
@BuiltValue()
abstract class PlacementCaseRouteDto
    implements Built<PlacementCaseRouteDto, PlacementCaseRouteDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The case version the decider read; a stale value is refused with WORKFLOW.VERSION.STALE
  @BuiltValueField(wireName: r'base_case_version')
  num get baseCaseVersion;

  /// The human-chosen recovery route; it must be one of the case kind's catalogue routes
  @BuiltValueField(wireName: r'route')
  PlacementCaseRouteDtoRouteEnum get route;
  // enum routeEnum {  emergency,  transfer,  review,  explicit_incomplete,  truthful_loss,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// explicit_incomplete only: the recorded incomplete or terminated FR-012 outcome of this placement
  @BuiltValueField(wireName: r'outcome_id')
  String? get outcomeId;

  /// review only: close the case with this review. An unsafe_placement case closes only through explicit_incomplete.
  @BuiltValueField(wireName: r'close')
  bool? get close;

  PlacementCaseRouteDto._();

  factory PlacementCaseRouteDto([
    void updates(PlacementCaseRouteDtoBuilder b),
  ]) = _$PlacementCaseRouteDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementCaseRouteDtoBuilder b) => b..close = false;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementCaseRouteDto> get serializer =>
      _$PlacementCaseRouteDtoSerializer();
}

class _$PlacementCaseRouteDtoSerializer
    implements PrimitiveSerializer<PlacementCaseRouteDto> {
  @override
  final Iterable<Type> types = const [
    PlacementCaseRouteDto,
    _$PlacementCaseRouteDto,
  ];

  @override
  final String wireName = r'PlacementCaseRouteDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementCaseRouteDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_case_version';
    yield serializers.serialize(
      object.baseCaseVersion,
      specifiedType: const FullType(num),
    );
    yield r'route';
    yield serializers.serialize(
      object.route,
      specifiedType: const FullType(PlacementCaseRouteDtoRouteEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.outcomeId != null) {
      yield r'outcome_id';
      yield serializers.serialize(
        object.outcomeId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.close != null) {
      yield r'close';
      yield serializers.serialize(
        object.close,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementCaseRouteDto object, {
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
    required PlacementCaseRouteDtoBuilder result,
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
        case r'base_case_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseCaseVersion = valueDes;
          break;
        case r'route':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlacementCaseRouteDtoRouteEnum,
                    ),
                  )
                  as PlacementCaseRouteDtoRouteEnum;
          result.route = valueDes;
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
        case r'outcome_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.outcomeId = valueDes;
          break;
        case r'close':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.close = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementCaseRouteDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementCaseRouteDtoBuilder();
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

class PlacementCaseRouteDtoRouteEnum extends EnumClass {
  /// The human-chosen recovery route; it must be one of the case kind's catalogue routes
  @BuiltValueEnumConst(wireName: r'emergency')
  static const PlacementCaseRouteDtoRouteEnum emergency =
      _$placementCaseRouteDtoRouteEnum_emergency;

  /// The human-chosen recovery route; it must be one of the case kind's catalogue routes
  @BuiltValueEnumConst(wireName: r'transfer')
  static const PlacementCaseRouteDtoRouteEnum transfer =
      _$placementCaseRouteDtoRouteEnum_transfer;

  /// The human-chosen recovery route; it must be one of the case kind's catalogue routes
  @BuiltValueEnumConst(wireName: r'review')
  static const PlacementCaseRouteDtoRouteEnum review =
      _$placementCaseRouteDtoRouteEnum_review;

  /// The human-chosen recovery route; it must be one of the case kind's catalogue routes
  @BuiltValueEnumConst(wireName: r'explicit_incomplete')
  static const PlacementCaseRouteDtoRouteEnum explicitIncomplete =
      _$placementCaseRouteDtoRouteEnum_explicitIncomplete;

  /// The human-chosen recovery route; it must be one of the case kind's catalogue routes
  @BuiltValueEnumConst(wireName: r'truthful_loss')
  static const PlacementCaseRouteDtoRouteEnum truthfulLoss =
      _$placementCaseRouteDtoRouteEnum_truthfulLoss;

  static Serializer<PlacementCaseRouteDtoRouteEnum> get serializer =>
      _$placementCaseRouteDtoRouteEnumSerializer;

  const PlacementCaseRouteDtoRouteEnum._(String name) : super(name);

  static BuiltSet<PlacementCaseRouteDtoRouteEnum> get values =>
      _$placementCaseRouteDtoRouteEnumValues;
  static PlacementCaseRouteDtoRouteEnum valueOf(String name) =>
      _$placementCaseRouteDtoRouteEnumValueOf(name);
}
