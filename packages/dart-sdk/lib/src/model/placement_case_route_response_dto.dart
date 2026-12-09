//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_case_route_response_dto.g.dart';

/// PlacementCaseRouteResponseDto
///
/// Properties:
/// * [id]
/// * [caseId]
/// * [route]
/// * [baseCaseVersion]
/// * [outcomeId]
/// * [closesCase]
/// * [decidedBy]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class PlacementCaseRouteResponseDto
    implements
        Built<
          PlacementCaseRouteResponseDto,
          PlacementCaseRouteResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  @BuiltValueField(wireName: r'route')
  PlacementCaseRouteResponseDtoRouteEnum get route;
  // enum routeEnum {  emergency,  transfer,  review,  explicit_incomplete,  truthful_loss,  };

  @BuiltValueField(wireName: r'base_case_version')
  num get baseCaseVersion;

  @BuiltValueField(wireName: r'outcome_id')
  String? get outcomeId;

  @BuiltValueField(wireName: r'closes_case')
  bool get closesCase;

  @BuiltValueField(wireName: r'decided_by')
  String get decidedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  PlacementCaseRouteResponseDto._();

  factory PlacementCaseRouteResponseDto([
    void updates(PlacementCaseRouteResponseDtoBuilder b),
  ]) = _$PlacementCaseRouteResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementCaseRouteResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementCaseRouteResponseDto> get serializer =>
      _$PlacementCaseRouteResponseDtoSerializer();
}

class _$PlacementCaseRouteResponseDtoSerializer
    implements PrimitiveSerializer<PlacementCaseRouteResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlacementCaseRouteResponseDto,
    _$PlacementCaseRouteResponseDto,
  ];

  @override
  final String wireName = r'PlacementCaseRouteResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementCaseRouteResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'route';
    yield serializers.serialize(
      object.route,
      specifiedType: const FullType(PlacementCaseRouteResponseDtoRouteEnum),
    );
    yield r'base_case_version';
    yield serializers.serialize(
      object.baseCaseVersion,
      specifiedType: const FullType(num),
    );
    yield r'outcome_id';
    yield object.outcomeId == null
        ? null
        : serializers.serialize(
            object.outcomeId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'closes_case';
    yield serializers.serialize(
      object.closesCase,
      specifiedType: const FullType(bool),
    );
    yield r'decided_by';
    yield serializers.serialize(
      object.decidedBy,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementCaseRouteResponseDto object, {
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
    required PlacementCaseRouteResponseDtoBuilder result,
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
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'route':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlacementCaseRouteResponseDtoRouteEnum,
                    ),
                  )
                  as PlacementCaseRouteResponseDtoRouteEnum;
          result.route = valueDes;
          break;
        case r'base_case_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseCaseVersion = valueDes;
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
        case r'closes_case':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.closesCase = valueDes;
          break;
        case r'decided_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decidedBy = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementCaseRouteResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementCaseRouteResponseDtoBuilder();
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

class PlacementCaseRouteResponseDtoRouteEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'emergency')
  static const PlacementCaseRouteResponseDtoRouteEnum emergency =
      _$placementCaseRouteResponseDtoRouteEnum_emergency;
  @BuiltValueEnumConst(wireName: r'transfer')
  static const PlacementCaseRouteResponseDtoRouteEnum transfer =
      _$placementCaseRouteResponseDtoRouteEnum_transfer;
  @BuiltValueEnumConst(wireName: r'review')
  static const PlacementCaseRouteResponseDtoRouteEnum review =
      _$placementCaseRouteResponseDtoRouteEnum_review;
  @BuiltValueEnumConst(wireName: r'explicit_incomplete')
  static const PlacementCaseRouteResponseDtoRouteEnum explicitIncomplete =
      _$placementCaseRouteResponseDtoRouteEnum_explicitIncomplete;
  @BuiltValueEnumConst(wireName: r'truthful_loss')
  static const PlacementCaseRouteResponseDtoRouteEnum truthfulLoss =
      _$placementCaseRouteResponseDtoRouteEnum_truthfulLoss;

  static Serializer<PlacementCaseRouteResponseDtoRouteEnum> get serializer =>
      _$placementCaseRouteResponseDtoRouteEnumSerializer;

  const PlacementCaseRouteResponseDtoRouteEnum._(String name) : super(name);

  static BuiltSet<PlacementCaseRouteResponseDtoRouteEnum> get values =>
      _$placementCaseRouteResponseDtoRouteEnumValues;
  static PlacementCaseRouteResponseDtoRouteEnum valueOf(String name) =>
      _$placementCaseRouteResponseDtoRouteEnumValueOf(name);
}
