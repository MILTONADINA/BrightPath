//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_placement_outcome_evidence_ref_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_outcome_item_dto.g.dart';

/// TvetPlacementOutcomeItemDto
///
/// Properties:
/// * [id]
/// * [placementId]
/// * [outcomeKind]
/// * [baseVersion]
/// * [reason]
/// * [evidenceRefs]
/// * [schemaVersion]
/// * [decidedBy]
/// * [intentId]
/// * [supersedes]
/// * [createdAt]
@BuiltValue()
abstract class TvetPlacementOutcomeItemDto
    implements
        Built<TvetPlacementOutcomeItemDto, TvetPlacementOutcomeItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'placement_id')
  String get placementId;

  @BuiltValueField(wireName: r'outcome_kind')
  TvetPlacementOutcomeItemDtoOutcomeKindEnum get outcomeKind;
  // enum outcomeKindEnum {  completed,  incomplete,  suspended,  terminated,  };

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence_refs')
  BuiltList<TvetPlacementOutcomeEvidenceRefDto> get evidenceRefs;

  @BuiltValueField(wireName: r'schema_version')
  num? get schemaVersion;

  @BuiltValueField(wireName: r'decided_by')
  String get decidedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'supersedes')
  String? get supersedes;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TvetPlacementOutcomeItemDto._();

  factory TvetPlacementOutcomeItemDto([
    void updates(TvetPlacementOutcomeItemDtoBuilder b),
  ]) = _$TvetPlacementOutcomeItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementOutcomeItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementOutcomeItemDto> get serializer =>
      _$TvetPlacementOutcomeItemDtoSerializer();
}

class _$TvetPlacementOutcomeItemDtoSerializer
    implements PrimitiveSerializer<TvetPlacementOutcomeItemDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementOutcomeItemDto,
    _$TvetPlacementOutcomeItemDto,
  ];

  @override
  final String wireName = r'TvetPlacementOutcomeItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementOutcomeItemDto object, {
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
    yield r'outcome_kind';
    yield serializers.serialize(
      object.outcomeKind,
      specifiedType: const FullType(TvetPlacementOutcomeItemDtoOutcomeKindEnum),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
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
        FullType(TvetPlacementOutcomeEvidenceRefDto),
      ]),
    );
    yield r'schema_version';
    yield object.schemaVersion == null
        ? null
        : serializers.serialize(
            object.schemaVersion,
            specifiedType: const FullType.nullable(num),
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
    yield r'supersedes';
    yield object.supersedes == null
        ? null
        : serializers.serialize(
            object.supersedes,
            specifiedType: const FullType.nullable(String),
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
    TvetPlacementOutcomeItemDto object, {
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
    required TvetPlacementOutcomeItemDtoBuilder result,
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
        case r'outcome_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TvetPlacementOutcomeItemDtoOutcomeKindEnum,
                    ),
                  )
                  as TvetPlacementOutcomeItemDtoOutcomeKindEnum;
          result.outcomeKind = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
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
                      FullType(TvetPlacementOutcomeEvidenceRefDto),
                    ]),
                  )
                  as BuiltList<TvetPlacementOutcomeEvidenceRefDto>;
          result.evidenceRefs.replace(valueDes);
          break;
        case r'schema_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.schemaVersion = valueDes;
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
        case r'supersedes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedes = valueDes;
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
  TvetPlacementOutcomeItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementOutcomeItemDtoBuilder();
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

class TvetPlacementOutcomeItemDtoOutcomeKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'completed')
  static const TvetPlacementOutcomeItemDtoOutcomeKindEnum completed =
      _$tvetPlacementOutcomeItemDtoOutcomeKindEnum_completed;
  @BuiltValueEnumConst(wireName: r'incomplete')
  static const TvetPlacementOutcomeItemDtoOutcomeKindEnum incomplete =
      _$tvetPlacementOutcomeItemDtoOutcomeKindEnum_incomplete;
  @BuiltValueEnumConst(wireName: r'suspended')
  static const TvetPlacementOutcomeItemDtoOutcomeKindEnum suspended =
      _$tvetPlacementOutcomeItemDtoOutcomeKindEnum_suspended;
  @BuiltValueEnumConst(wireName: r'terminated')
  static const TvetPlacementOutcomeItemDtoOutcomeKindEnum terminated =
      _$tvetPlacementOutcomeItemDtoOutcomeKindEnum_terminated;

  static Serializer<TvetPlacementOutcomeItemDtoOutcomeKindEnum>
  get serializer => _$tvetPlacementOutcomeItemDtoOutcomeKindEnumSerializer;

  const TvetPlacementOutcomeItemDtoOutcomeKindEnum._(String name) : super(name);

  static BuiltSet<TvetPlacementOutcomeItemDtoOutcomeKindEnum> get values =>
      _$tvetPlacementOutcomeItemDtoOutcomeKindEnumValues;
  static TvetPlacementOutcomeItemDtoOutcomeKindEnum valueOf(String name) =>
      _$tvetPlacementOutcomeItemDtoOutcomeKindEnumValueOf(name);
}
