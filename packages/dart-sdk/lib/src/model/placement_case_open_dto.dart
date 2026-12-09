//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_case_open_dto.g.dart';

/// PlacementCaseOpenDto
///
/// Properties:
/// * [intentId]
/// * [kind]
/// * [baseVersion] - The placement version the operator read; a stale value is refused with WORKFLOW.VERSION.STALE
/// * [ownerId] - The human owner of the case: staff of the placement school. Every case has one; automation never owns a case.
/// * [reason]
/// * [subjectId] - disputed_entry: the open dispute id; changed_supervisor: the current supervisor assignment id. Not accepted for other kinds.
/// * [declaredUnsyncedCount] - device_loss only: the number of entries the learner declares were never synced. A declared count, stored as a claim; nothing is reconstructed from it.
@BuiltValue()
abstract class PlacementCaseOpenDto
    implements Built<PlacementCaseOpenDto, PlacementCaseOpenDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  PlacementCaseOpenDtoKindEnum get kind;
  // enum kindEnum {  employer_outage,  changed_supervisor,  unsafe_placement,  disputed_entry,  device_loss,  early_termination,  };

  /// The placement version the operator read; a stale value is refused with WORKFLOW.VERSION.STALE
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// The human owner of the case: staff of the placement school. Every case has one; automation never owns a case.
  @BuiltValueField(wireName: r'owner_id')
  String get ownerId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// disputed_entry: the open dispute id; changed_supervisor: the current supervisor assignment id. Not accepted for other kinds.
  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  /// device_loss only: the number of entries the learner declares were never synced. A declared count, stored as a claim; nothing is reconstructed from it.
  @BuiltValueField(wireName: r'declared_unsynced_count')
  JsonObject? get declaredUnsyncedCount;

  PlacementCaseOpenDto._();

  factory PlacementCaseOpenDto([void updates(PlacementCaseOpenDtoBuilder b)]) =
      _$PlacementCaseOpenDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementCaseOpenDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementCaseOpenDto> get serializer =>
      _$PlacementCaseOpenDtoSerializer();
}

class _$PlacementCaseOpenDtoSerializer
    implements PrimitiveSerializer<PlacementCaseOpenDto> {
  @override
  final Iterable<Type> types = const [
    PlacementCaseOpenDto,
    _$PlacementCaseOpenDto,
  ];

  @override
  final String wireName = r'PlacementCaseOpenDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementCaseOpenDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(PlacementCaseOpenDtoKindEnum),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'owner_id';
    yield serializers.serialize(
      object.ownerId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.subjectId != null) {
      yield r'subject_id';
      yield serializers.serialize(
        object.subjectId,
        specifiedType: const FullType.nullable(String),
      );
    }
    if (object.declaredUnsyncedCount != null) {
      yield r'declared_unsynced_count';
      yield serializers.serialize(
        object.declaredUnsyncedCount,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementCaseOpenDto object, {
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
    required PlacementCaseOpenDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(PlacementCaseOpenDtoKindEnum),
                  )
                  as PlacementCaseOpenDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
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
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.declaredUnsyncedCount = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementCaseOpenDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementCaseOpenDtoBuilder();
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

class PlacementCaseOpenDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'employer_outage')
  static const PlacementCaseOpenDtoKindEnum employerOutage =
      _$placementCaseOpenDtoKindEnum_employerOutage;
  @BuiltValueEnumConst(wireName: r'changed_supervisor')
  static const PlacementCaseOpenDtoKindEnum changedSupervisor =
      _$placementCaseOpenDtoKindEnum_changedSupervisor;
  @BuiltValueEnumConst(wireName: r'unsafe_placement')
  static const PlacementCaseOpenDtoKindEnum unsafePlacement =
      _$placementCaseOpenDtoKindEnum_unsafePlacement;
  @BuiltValueEnumConst(wireName: r'disputed_entry')
  static const PlacementCaseOpenDtoKindEnum disputedEntry =
      _$placementCaseOpenDtoKindEnum_disputedEntry;
  @BuiltValueEnumConst(wireName: r'device_loss')
  static const PlacementCaseOpenDtoKindEnum deviceLoss =
      _$placementCaseOpenDtoKindEnum_deviceLoss;
  @BuiltValueEnumConst(wireName: r'early_termination')
  static const PlacementCaseOpenDtoKindEnum earlyTermination =
      _$placementCaseOpenDtoKindEnum_earlyTermination;

  static Serializer<PlacementCaseOpenDtoKindEnum> get serializer =>
      _$placementCaseOpenDtoKindEnumSerializer;

  const PlacementCaseOpenDtoKindEnum._(String name) : super(name);

  static BuiltSet<PlacementCaseOpenDtoKindEnum> get values =>
      _$placementCaseOpenDtoKindEnumValues;
  static PlacementCaseOpenDtoKindEnum valueOf(String name) =>
      _$placementCaseOpenDtoKindEnumValueOf(name);
}
