//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/placement_case_route_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_case_response_dto.g.dart';

/// PlacementCaseResponseDto
///
/// Properties:
/// * [id]
/// * [placementId]
/// * [kind]
/// * [state]
/// * [caseVersion]
/// * [ownerId]
/// * [placementBaseVersion]
/// * [placementStatusAtOpen]
/// * [suspendedPlacement] - True when opening this case suspended the placement
/// * [subjectId]
/// * [declaredUnsyncedCount]
/// * [syncedEntryCount] - device_loss only: log entries the server already held when the loss was recorded; only these count as evidence
/// * [reason]
/// * [intentId]
/// * [openedBy]
/// * [createdAt]
/// * [updatedAt]
/// * [routes]
@BuiltValue()
abstract class PlacementCaseResponseDto
    implements
        Built<PlacementCaseResponseDto, PlacementCaseResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'placement_id')
  String get placementId;

  @BuiltValueField(wireName: r'kind')
  PlacementCaseResponseDtoKindEnum get kind;
  // enum kindEnum {  employer_outage,  changed_supervisor,  unsafe_placement,  disputed_entry,  device_loss,  early_termination,  };

  @BuiltValueField(wireName: r'state')
  PlacementCaseResponseDtoStateEnum get state;
  // enum stateEnum {  open,  routed,  closed,  };

  @BuiltValueField(wireName: r'case_version')
  num get caseVersion;

  @BuiltValueField(wireName: r'owner_id')
  String get ownerId;

  @BuiltValueField(wireName: r'placement_base_version')
  num get placementBaseVersion;

  @BuiltValueField(wireName: r'placement_status_at_open')
  String get placementStatusAtOpen;

  /// True when opening this case suspended the placement
  @BuiltValueField(wireName: r'suspended_placement')
  bool get suspendedPlacement;

  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  @BuiltValueField(wireName: r'declared_unsynced_count')
  num? get declaredUnsyncedCount;

  /// device_loss only: log entries the server already held when the loss was recorded; only these count as evidence
  @BuiltValueField(wireName: r'synced_entry_count')
  num? get syncedEntryCount;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'opened_by')
  String get openedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'routes')
  BuiltList<PlacementCaseRouteResponseDto>? get routes;

  PlacementCaseResponseDto._();

  factory PlacementCaseResponseDto([
    void updates(PlacementCaseResponseDtoBuilder b),
  ]) = _$PlacementCaseResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementCaseResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementCaseResponseDto> get serializer =>
      _$PlacementCaseResponseDtoSerializer();
}

class _$PlacementCaseResponseDtoSerializer
    implements PrimitiveSerializer<PlacementCaseResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlacementCaseResponseDto,
    _$PlacementCaseResponseDto,
  ];

  @override
  final String wireName = r'PlacementCaseResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementCaseResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'placement_id';
    yield serializers.serialize(
      object.placementId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(PlacementCaseResponseDtoKindEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(PlacementCaseResponseDtoStateEnum),
    );
    yield r'case_version';
    yield serializers.serialize(
      object.caseVersion,
      specifiedType: const FullType(num),
    );
    yield r'owner_id';
    yield serializers.serialize(
      object.ownerId,
      specifiedType: const FullType(String),
    );
    yield r'placement_base_version';
    yield serializers.serialize(
      object.placementBaseVersion,
      specifiedType: const FullType(num),
    );
    yield r'placement_status_at_open';
    yield serializers.serialize(
      object.placementStatusAtOpen,
      specifiedType: const FullType(String),
    );
    yield r'suspended_placement';
    yield serializers.serialize(
      object.suspendedPlacement,
      specifiedType: const FullType(bool),
    );
    yield r'subject_id';
    yield object.subjectId == null
        ? null
        : serializers.serialize(
            object.subjectId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'declared_unsynced_count';
    yield object.declaredUnsyncedCount == null
        ? null
        : serializers.serialize(
            object.declaredUnsyncedCount,
            specifiedType: const FullType.nullable(num),
          );
    yield r'synced_entry_count';
    yield object.syncedEntryCount == null
        ? null
        : serializers.serialize(
            object.syncedEntryCount,
            specifiedType: const FullType.nullable(num),
          );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'opened_by';
    yield serializers.serialize(
      object.openedBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.routes != null) {
      yield r'routes';
      yield serializers.serialize(
        object.routes,
        specifiedType: const FullType(BuiltList, [
          FullType(PlacementCaseRouteResponseDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementCaseResponseDto object, {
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
    required PlacementCaseResponseDtoBuilder result,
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
        case r'placement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.placementId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlacementCaseResponseDtoKindEnum,
                    ),
                  )
                  as PlacementCaseResponseDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlacementCaseResponseDtoStateEnum,
                    ),
                  )
                  as PlacementCaseResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'case_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.caseVersion = valueDes;
          break;
        case r'owner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.ownerId = valueDes;
          break;
        case r'placement_base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.placementBaseVersion = valueDes;
          break;
        case r'placement_status_at_open':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.placementStatusAtOpen = valueDes;
          break;
        case r'suspended_placement':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.suspendedPlacement = valueDes;
          break;
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.subjectId = valueDes;
          break;
        case r'declared_unsynced_count':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.declaredUnsyncedCount = valueDes;
          break;
        case r'synced_entry_count':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.syncedEntryCount = valueDes;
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'opened_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.openedBy = valueDes;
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
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'routes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PlacementCaseRouteResponseDto),
                    ]),
                  )
                  as BuiltList<PlacementCaseRouteResponseDto>;
          result.routes.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementCaseResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementCaseResponseDtoBuilder();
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

class PlacementCaseResponseDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'employer_outage')
  static const PlacementCaseResponseDtoKindEnum employerOutage =
      _$placementCaseResponseDtoKindEnum_employerOutage;
  @BuiltValueEnumConst(wireName: r'changed_supervisor')
  static const PlacementCaseResponseDtoKindEnum changedSupervisor =
      _$placementCaseResponseDtoKindEnum_changedSupervisor;
  @BuiltValueEnumConst(wireName: r'unsafe_placement')
  static const PlacementCaseResponseDtoKindEnum unsafePlacement =
      _$placementCaseResponseDtoKindEnum_unsafePlacement;
  @BuiltValueEnumConst(wireName: r'disputed_entry')
  static const PlacementCaseResponseDtoKindEnum disputedEntry =
      _$placementCaseResponseDtoKindEnum_disputedEntry;
  @BuiltValueEnumConst(wireName: r'device_loss')
  static const PlacementCaseResponseDtoKindEnum deviceLoss =
      _$placementCaseResponseDtoKindEnum_deviceLoss;
  @BuiltValueEnumConst(wireName: r'early_termination')
  static const PlacementCaseResponseDtoKindEnum earlyTermination =
      _$placementCaseResponseDtoKindEnum_earlyTermination;

  static Serializer<PlacementCaseResponseDtoKindEnum> get serializer =>
      _$placementCaseResponseDtoKindEnumSerializer;

  const PlacementCaseResponseDtoKindEnum._(String name) : super(name);

  static BuiltSet<PlacementCaseResponseDtoKindEnum> get values =>
      _$placementCaseResponseDtoKindEnumValues;
  static PlacementCaseResponseDtoKindEnum valueOf(String name) =>
      _$placementCaseResponseDtoKindEnumValueOf(name);
}

class PlacementCaseResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'open')
  static const PlacementCaseResponseDtoStateEnum open =
      _$placementCaseResponseDtoStateEnum_open;
  @BuiltValueEnumConst(wireName: r'routed')
  static const PlacementCaseResponseDtoStateEnum routed =
      _$placementCaseResponseDtoStateEnum_routed;
  @BuiltValueEnumConst(wireName: r'closed')
  static const PlacementCaseResponseDtoStateEnum closed =
      _$placementCaseResponseDtoStateEnum_closed;

  static Serializer<PlacementCaseResponseDtoStateEnum> get serializer =>
      _$placementCaseResponseDtoStateEnumSerializer;

  const PlacementCaseResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<PlacementCaseResponseDtoStateEnum> get values =>
      _$placementCaseResponseDtoStateEnumValues;
  static PlacementCaseResponseDtoStateEnum valueOf(String name) =>
      _$placementCaseResponseDtoStateEnumValueOf(name);
}
