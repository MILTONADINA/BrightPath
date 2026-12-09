//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_result_version_response_dto.g.dart';

/// PlacementResultVersionResponseDto
///
/// Properties:
/// * [id]
/// * [placementId]
/// * [versionNo]
/// * [outcomeId]
/// * [outcomeKind]
/// * [basis]
/// * [appealId]
/// * [appealDecision]
/// * [reason]
/// * [publishedBy]
/// * [intentId]
/// * [supersedes]
/// * [createdAt]
@BuiltValue()
abstract class PlacementResultVersionResponseDto
    implements
        Built<
          PlacementResultVersionResponseDto,
          PlacementResultVersionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'placement_id')
  String get placementId;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  @BuiltValueField(wireName: r'outcome_id')
  String get outcomeId;

  @BuiltValueField(wireName: r'outcome_kind')
  PlacementResultVersionResponseDtoOutcomeKindEnum get outcomeKind;
  // enum outcomeKindEnum {  completed,  incomplete,  suspended,  terminated,  };

  @BuiltValueField(wireName: r'basis')
  PlacementResultVersionResponseDtoBasisEnum get basis;
  // enum basisEnum {  publication,  appeal_resolution,  };

  @BuiltValueField(wireName: r'appeal_id')
  String? get appealId;

  @BuiltValueField(wireName: r'appeal_decision')
  PlacementResultVersionResponseDtoAppealDecisionEnum? get appealDecision;
  // enum appealDecisionEnum {  upheld,  varied,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'published_by')
  String get publishedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'supersedes')
  String? get supersedes;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  PlacementResultVersionResponseDto._();

  factory PlacementResultVersionResponseDto([
    void updates(PlacementResultVersionResponseDtoBuilder b),
  ]) = _$PlacementResultVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementResultVersionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementResultVersionResponseDto> get serializer =>
      _$PlacementResultVersionResponseDtoSerializer();
}

class _$PlacementResultVersionResponseDtoSerializer
    implements PrimitiveSerializer<PlacementResultVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlacementResultVersionResponseDto,
    _$PlacementResultVersionResponseDto,
  ];

  @override
  final String wireName = r'PlacementResultVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementResultVersionResponseDto object, {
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
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
    yield r'outcome_id';
    yield serializers.serialize(
      object.outcomeId,
      specifiedType: const FullType(String),
    );
    yield r'outcome_kind';
    yield serializers.serialize(
      object.outcomeKind,
      specifiedType: const FullType(
        PlacementResultVersionResponseDtoOutcomeKindEnum,
      ),
    );
    yield r'basis';
    yield serializers.serialize(
      object.basis,
      specifiedType: const FullType(PlacementResultVersionResponseDtoBasisEnum),
    );
    yield r'appeal_id';
    yield object.appealId == null
        ? null
        : serializers.serialize(
            object.appealId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'appeal_decision';
    yield object.appealDecision == null
        ? null
        : serializers.serialize(
            object.appealDecision,
            specifiedType: const FullType.nullable(
              PlacementResultVersionResponseDtoAppealDecisionEnum,
            ),
          );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'published_by';
    yield serializers.serialize(
      object.publishedBy,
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
    PlacementResultVersionResponseDto object, {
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
    required PlacementResultVersionResponseDtoBuilder result,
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
        case r'version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.versionNo = valueDes;
          break;
        case r'outcome_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcomeId = valueDes;
          break;
        case r'outcome_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlacementResultVersionResponseDtoOutcomeKindEnum,
                    ),
                  )
                  as PlacementResultVersionResponseDtoOutcomeKindEnum;
          result.outcomeKind = valueDes;
          break;
        case r'basis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlacementResultVersionResponseDtoBasisEnum,
                    ),
                  )
                  as PlacementResultVersionResponseDtoBasisEnum;
          result.basis = valueDes;
          break;
        case r'appeal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.appealId = valueDes;
          break;
        case r'appeal_decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      PlacementResultVersionResponseDtoAppealDecisionEnum,
                    ),
                  )
                  as PlacementResultVersionResponseDtoAppealDecisionEnum?;
          if (valueDes == null) continue;
          result.appealDecision = valueDes;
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
        case r'published_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.publishedBy = valueDes;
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
  PlacementResultVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementResultVersionResponseDtoBuilder();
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

class PlacementResultVersionResponseDtoOutcomeKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'completed')
  static const PlacementResultVersionResponseDtoOutcomeKindEnum completed =
      _$placementResultVersionResponseDtoOutcomeKindEnum_completed;
  @BuiltValueEnumConst(wireName: r'incomplete')
  static const PlacementResultVersionResponseDtoOutcomeKindEnum incomplete =
      _$placementResultVersionResponseDtoOutcomeKindEnum_incomplete;
  @BuiltValueEnumConst(wireName: r'suspended')
  static const PlacementResultVersionResponseDtoOutcomeKindEnum suspended =
      _$placementResultVersionResponseDtoOutcomeKindEnum_suspended;
  @BuiltValueEnumConst(wireName: r'terminated')
  static const PlacementResultVersionResponseDtoOutcomeKindEnum terminated =
      _$placementResultVersionResponseDtoOutcomeKindEnum_terminated;

  static Serializer<PlacementResultVersionResponseDtoOutcomeKindEnum>
  get serializer =>
      _$placementResultVersionResponseDtoOutcomeKindEnumSerializer;

  const PlacementResultVersionResponseDtoOutcomeKindEnum._(String name)
    : super(name);

  static BuiltSet<PlacementResultVersionResponseDtoOutcomeKindEnum>
  get values => _$placementResultVersionResponseDtoOutcomeKindEnumValues;
  static PlacementResultVersionResponseDtoOutcomeKindEnum valueOf(
    String name,
  ) => _$placementResultVersionResponseDtoOutcomeKindEnumValueOf(name);
}

class PlacementResultVersionResponseDtoBasisEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'publication')
  static const PlacementResultVersionResponseDtoBasisEnum publication =
      _$placementResultVersionResponseDtoBasisEnum_publication;
  @BuiltValueEnumConst(wireName: r'appeal_resolution')
  static const PlacementResultVersionResponseDtoBasisEnum appealResolution =
      _$placementResultVersionResponseDtoBasisEnum_appealResolution;

  static Serializer<PlacementResultVersionResponseDtoBasisEnum>
  get serializer => _$placementResultVersionResponseDtoBasisEnumSerializer;

  const PlacementResultVersionResponseDtoBasisEnum._(String name) : super(name);

  static BuiltSet<PlacementResultVersionResponseDtoBasisEnum> get values =>
      _$placementResultVersionResponseDtoBasisEnumValues;
  static PlacementResultVersionResponseDtoBasisEnum valueOf(String name) =>
      _$placementResultVersionResponseDtoBasisEnumValueOf(name);
}

class PlacementResultVersionResponseDtoAppealDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'upheld')
  static const PlacementResultVersionResponseDtoAppealDecisionEnum upheld =
      _$placementResultVersionResponseDtoAppealDecisionEnum_upheld;
  @BuiltValueEnumConst(wireName: r'varied')
  static const PlacementResultVersionResponseDtoAppealDecisionEnum varied =
      _$placementResultVersionResponseDtoAppealDecisionEnum_varied;

  static Serializer<PlacementResultVersionResponseDtoAppealDecisionEnum>
  get serializer =>
      _$placementResultVersionResponseDtoAppealDecisionEnumSerializer;

  const PlacementResultVersionResponseDtoAppealDecisionEnum._(String name)
    : super(name);

  static BuiltSet<PlacementResultVersionResponseDtoAppealDecisionEnum>
  get values => _$placementResultVersionResponseDtoAppealDecisionEnumValues;
  static PlacementResultVersionResponseDtoAppealDecisionEnum valueOf(
    String name,
  ) => _$placementResultVersionResponseDtoAppealDecisionEnumValueOf(name);
}
