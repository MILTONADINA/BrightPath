//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/lms_plan_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_governed_record_row_dto.g.dart';

/// LmsGovernedRecordRowDto
///
/// Properties:
/// * [id]
/// * [chainId]
/// * [version]
/// * [stage]
/// * [action]
/// * [reason]
/// * [drafterId]
/// * [publisherId]
/// * [createdAt]
/// * [contributionId]
/// * [planKey]
/// * [policyRef]
/// * [items]
/// * [profileId]
/// * [proofKind]
/// * [receiptRef]
/// * [inForce]
/// * [publishable]
/// * [subjects]
@BuiltValue()
abstract class LmsGovernedRecordRowDto
    implements Built<LmsGovernedRecordRowDto, LmsGovernedRecordRowDtoBuilder> {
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

  @BuiltValueField(wireName: r'drafterId')
  String get drafterId;

  @BuiltValueField(wireName: r'publisherId')
  String? get publisherId;

  @BuiltValueField(wireName: r'createdAt')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'contributionId')
  String? get contributionId;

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

  @BuiltValueField(wireName: r'inForce')
  bool get inForce;

  @BuiltValueField(wireName: r'publishable')
  bool get publishable;

  @BuiltValueField(wireName: r'subjects')
  BuiltList<String> get subjects;

  LmsGovernedRecordRowDto._();

  factory LmsGovernedRecordRowDto(
          [void updates(LmsGovernedRecordRowDtoBuilder b)]) =
      _$LmsGovernedRecordRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsGovernedRecordRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsGovernedRecordRowDto> get serializer =>
      _$LmsGovernedRecordRowDtoSerializer();
}

class _$LmsGovernedRecordRowDtoSerializer
    implements PrimitiveSerializer<LmsGovernedRecordRowDto> {
  @override
  final Iterable<Type> types = const [
    LmsGovernedRecordRowDto,
    _$LmsGovernedRecordRowDto
  ];

  @override
  final String wireName = r'LmsGovernedRecordRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsGovernedRecordRowDto object, {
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
    yield r'createdAt';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.contributionId != null) {
      yield r'contributionId';
      yield serializers.serialize(
        object.contributionId,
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
    yield r'inForce';
    yield serializers.serialize(
      object.inForce,
      specifiedType: const FullType(bool),
    );
    yield r'publishable';
    yield serializers.serialize(
      object.publishable,
      specifiedType: const FullType(bool),
    );
    yield r'subjects';
    yield serializers.serialize(
      object.subjects,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsGovernedRecordRowDto object, {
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
    required LmsGovernedRecordRowDtoBuilder result,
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
        case r'createdAt':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'contributionId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.contributionId = valueDes;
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
        case r'inForce':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.inForce = valueDes;
          break;
        case r'publishable':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.publishable = valueDes;
          break;
        case r'subjects':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.subjects.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsGovernedRecordRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsGovernedRecordRowDtoBuilder();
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
