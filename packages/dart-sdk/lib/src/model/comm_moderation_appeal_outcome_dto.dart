//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_appeal_outcome_dto.g.dart';

/// CommModerationAppealOutcomeDto
///
/// Properties:
/// * [intentId] - Idempotency key for this step
/// * [reasons] - Plain-language reasons recorded with the step
/// * [reviewedVersion] - The sequence number of the last step the reviewer read; a case that changed since is refused
/// * [outcome]
/// * [namedVersionIds] - Message versions this outcome names. On an upheld appeal, a restoration restores only the most recent of them (BP-BLUEPRINT-0296-R02-AC-001).
@BuiltValue()
abstract class CommModerationAppealOutcomeDto
    implements
        Built<CommModerationAppealOutcomeDto,
            CommModerationAppealOutcomeDtoBuilder> {
  /// Idempotency key for this step
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Plain-language reasons recorded with the step
  @BuiltValueField(wireName: r'reasons')
  String get reasons;

  /// The sequence number of the last step the reviewer read; a case that changed since is refused
  @BuiltValueField(wireName: r'reviewed_version')
  num get reviewedVersion;

  @BuiltValueField(wireName: r'outcome')
  CommModerationAppealOutcomeDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  upheld,  overturned,  };

  /// Message versions this outcome names. On an upheld appeal, a restoration restores only the most recent of them (BP-BLUEPRINT-0296-R02-AC-001).
  @BuiltValueField(wireName: r'named_version_ids')
  BuiltList<String>? get namedVersionIds;

  CommModerationAppealOutcomeDto._();

  factory CommModerationAppealOutcomeDto(
          [void updates(CommModerationAppealOutcomeDtoBuilder b)]) =
      _$CommModerationAppealOutcomeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationAppealOutcomeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationAppealOutcomeDto> get serializer =>
      _$CommModerationAppealOutcomeDtoSerializer();
}

class _$CommModerationAppealOutcomeDtoSerializer
    implements PrimitiveSerializer<CommModerationAppealOutcomeDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationAppealOutcomeDto,
    _$CommModerationAppealOutcomeDto
  ];

  @override
  final String wireName = r'CommModerationAppealOutcomeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationAppealOutcomeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reasons';
    yield serializers.serialize(
      object.reasons,
      specifiedType: const FullType(String),
    );
    yield r'reviewed_version';
    yield serializers.serialize(
      object.reviewedVersion,
      specifiedType: const FullType(num),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(CommModerationAppealOutcomeDtoOutcomeEnum),
    );
    if (object.namedVersionIds != null) {
      yield r'named_version_ids';
      yield serializers.serialize(
        object.namedVersionIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationAppealOutcomeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required CommModerationAppealOutcomeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'reasons':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reasons = valueDes;
          break;
        case r'reviewed_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.reviewedVersion = valueDes;
          break;
        case r'outcome':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CommModerationAppealOutcomeDtoOutcomeEnum),
          ) as CommModerationAppealOutcomeDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'named_version_ids':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.namedVersionIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommModerationAppealOutcomeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationAppealOutcomeDtoBuilder();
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

class CommModerationAppealOutcomeDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'upheld')
  static const CommModerationAppealOutcomeDtoOutcomeEnum upheld =
      _$commModerationAppealOutcomeDtoOutcomeEnum_upheld;
  @BuiltValueEnumConst(wireName: r'overturned')
  static const CommModerationAppealOutcomeDtoOutcomeEnum overturned =
      _$commModerationAppealOutcomeDtoOutcomeEnum_overturned;

  static Serializer<CommModerationAppealOutcomeDtoOutcomeEnum> get serializer =>
      _$commModerationAppealOutcomeDtoOutcomeEnumSerializer;

  const CommModerationAppealOutcomeDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<CommModerationAppealOutcomeDtoOutcomeEnum> get values =>
      _$commModerationAppealOutcomeDtoOutcomeEnumValues;
  static CommModerationAppealOutcomeDtoOutcomeEnum valueOf(String name) =>
      _$commModerationAppealOutcomeDtoOutcomeEnumValueOf(name);
}
