//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_plan_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_governed_record_view_dto.g.dart';

/// LmsGovernedRecordViewDto
///
/// Properties:
/// * [id]
/// * [chainId]
/// * [version]
/// * [stage]
/// * [action]
/// * [reason]
/// * [evidenceRef]
/// * [drafterId]
/// * [publisherId]
/// * [effectiveFrom]
/// * [effectiveUntil]
/// * [contributionId]
/// * [holdRef]
/// * [planKey]
/// * [policyRef]
/// * [items]
/// * [profileId]
/// * [proofKind]
/// * [receiptRef]
@BuiltValue()
abstract class LmsGovernedRecordViewDto
    implements
        Built<LmsGovernedRecordViewDto, LmsGovernedRecordViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'chainId')
  String get chainId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'stage')
  String get stage;

  @BuiltValueField(wireName: r'action')
  String get action;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'drafterId')
  String get drafterId;

  @BuiltValueField(wireName: r'publisherId')
  String? get publisherId;

  @BuiltValueField(wireName: r'effectiveFrom')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effectiveUntil')
  DateTime? get effectiveUntil;

  @BuiltValueField(wireName: r'contributionId')
  String? get contributionId;

  @BuiltValueField(wireName: r'holdRef')
  String? get holdRef;

  @BuiltValueField(wireName: r'planKey')
  String? get planKey;

  @BuiltValueField(wireName: r'policyRef')
  String? get policyRef;

  @BuiltValueField(wireName: r'items')
  BuiltList<LmsPlanItemDto>? get items;

  @BuiltValueField(wireName: r'profileId')
  String? get profileId;

  @BuiltValueField(wireName: r'proofKind')
  String? get proofKind;

  @BuiltValueField(wireName: r'receiptRef')
  String? get receiptRef;

  LmsGovernedRecordViewDto._();

  factory LmsGovernedRecordViewDto(
          [void updates(LmsGovernedRecordViewDtoBuilder b)]) =
      _$LmsGovernedRecordViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsGovernedRecordViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsGovernedRecordViewDto> get serializer =>
      _$LmsGovernedRecordViewDtoSerializer();
}

class _$LmsGovernedRecordViewDtoSerializer
    implements PrimitiveSerializer<LmsGovernedRecordViewDto> {
  @override
  final Iterable<Type> types = const [
    LmsGovernedRecordViewDto,
    _$LmsGovernedRecordViewDto
  ];

  @override
  final String wireName = r'LmsGovernedRecordViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsGovernedRecordViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'chainId';
    yield serializers.serialize(
      object.chainId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'stage';
    yield serializers.serialize(
      object.stage,
      specifiedType: const FullType(String),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidenceRef';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'drafterId';
    yield serializers.serialize(
      object.drafterId,
      specifiedType: const FullType(String),
    );
    yield r'publisherId';
    yield object.publisherId == null
        ? null
        : serializers.serialize(
            object.publisherId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effectiveUntil';
    yield object.effectiveUntil == null
        ? null
        : serializers.serialize(
            object.effectiveUntil,
            specifiedType: const FullType.nullable(DateTime),
          );
    if (object.contributionId != null) {
      yield r'contributionId';
      yield serializers.serialize(
        object.contributionId,
        specifiedType: const FullType(String),
      );
    }
    if (object.holdRef != null) {
      yield r'holdRef';
      yield serializers.serialize(
        object.holdRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.planKey != null) {
      yield r'planKey';
      yield serializers.serialize(
        object.planKey,
        specifiedType: const FullType(String),
      );
    }
    if (object.policyRef != null) {
      yield r'policyRef';
      yield serializers.serialize(
        object.policyRef,
        specifiedType: const FullType(String),
      );
    }
    if (object.items != null) {
      yield r'items';
      yield serializers.serialize(
        object.items,
        specifiedType: const FullType(BuiltList, [FullType(LmsPlanItemDto)]),
      );
    }
    if (object.profileId != null) {
      yield r'profileId';
      yield serializers.serialize(
        object.profileId,
        specifiedType: const FullType(String),
      );
    }
    if (object.proofKind != null) {
      yield r'proofKind';
      yield serializers.serialize(
        object.proofKind,
        specifiedType: const FullType(String),
      );
    }
    if (object.receiptRef != null) {
      yield r'receiptRef';
      yield serializers.serialize(
        object.receiptRef,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsGovernedRecordViewDto object, {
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
    required LmsGovernedRecordViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'chainId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.chainId = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'stage':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.stage = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.action = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidenceRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceRef = valueDes;
          break;
        case r'drafterId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.drafterId = valueDes;
          break;
        case r'publisherId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.publisherId = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effectiveUntil':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.effectiveUntil = valueDes;
          break;
        case r'contributionId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.contributionId = valueDes;
          break;
        case r'holdRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.holdRef = valueDes;
          break;
        case r'planKey':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.planKey = valueDes;
          break;
        case r'policyRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyRef = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(LmsPlanItemDto)]),
          ) as BuiltList<LmsPlanItemDto>;
          result.items.replace(valueDes);
          break;
        case r'profileId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.profileId = valueDes;
          break;
        case r'proofKind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.proofKind = valueDes;
          break;
        case r'receiptRef':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.receiptRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsGovernedRecordViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsGovernedRecordViewDtoBuilder();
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
