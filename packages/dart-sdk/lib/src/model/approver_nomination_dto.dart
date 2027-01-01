//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'approver_nomination_dto.g.dart';

/// ApproverNominationDto
///
/// Properties:
/// * [id]
/// * [family]
/// * [personId]
/// * [personName] - The named person's display name in this tenant
/// * [namedBy]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [state] - NOT_ACTIVE: not ended or withdrawn, but the person is not now an active member of the school, so it counts for nothing until they are
/// * [withdrawnAt]
/// * [withdrawalReason]
/// * [supersedesId]
@BuiltValue()
abstract class ApproverNominationDto
    implements Built<ApproverNominationDto, ApproverNominationDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'family')
  String get family;

  @BuiltValueField(wireName: r'person_id')
  String get personId;

  /// The named person's display name in this tenant
  @BuiltValueField(wireName: r'person_name')
  String? get personName;

  @BuiltValueField(wireName: r'named_by')
  String get namedBy;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  /// NOT_ACTIVE: not ended or withdrawn, but the person is not now an active member of the school, so it counts for nothing until they are
  @BuiltValueField(wireName: r'state')
  ApproverNominationDtoStateEnum get state;
  // enum stateEnum {  SCHEDULED,  ACTIVE,  ENDED,  WITHDRAWN,  NOT_ACTIVE,  };

  @BuiltValueField(wireName: r'withdrawn_at')
  DateTime? get withdrawnAt;

  @BuiltValueField(wireName: r'withdrawal_reason')
  String? get withdrawalReason;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  ApproverNominationDto._();

  factory ApproverNominationDto(
      [void updates(ApproverNominationDtoBuilder b)]) = _$ApproverNominationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ApproverNominationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ApproverNominationDto> get serializer =>
      _$ApproverNominationDtoSerializer();
}

class _$ApproverNominationDtoSerializer
    implements PrimitiveSerializer<ApproverNominationDto> {
  @override
  final Iterable<Type> types = const [
    ApproverNominationDto,
    _$ApproverNominationDto
  ];

  @override
  final String wireName = r'ApproverNominationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ApproverNominationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(String),
    );
    yield r'person_id';
    yield serializers.serialize(
      object.personId,
      specifiedType: const FullType(String),
    );
    yield r'person_name';
    yield object.personName == null
        ? null
        : serializers.serialize(
            object.personName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'named_by';
    yield serializers.serialize(
      object.namedBy,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(ApproverNominationDtoStateEnum),
    );
    yield r'withdrawn_at';
    yield object.withdrawnAt == null
        ? null
        : serializers.serialize(
            object.withdrawnAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'withdrawal_reason';
    yield object.withdrawalReason == null
        ? null
        : serializers.serialize(
            object.withdrawalReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ApproverNominationDto object, {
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
    required ApproverNominationDtoBuilder result,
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
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.family = valueDes;
          break;
        case r'person_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.personId = valueDes;
          break;
        case r'person_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.personName = valueDes;
          break;
        case r'named_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.namedBy = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ApproverNominationDtoStateEnum),
          ) as ApproverNominationDtoStateEnum;
          result.state = valueDes;
          break;
        case r'withdrawn_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.withdrawnAt = valueDes;
          break;
        case r'withdrawal_reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.withdrawalReason = valueDes;
          break;
        case r'supersedes_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ApproverNominationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ApproverNominationDtoBuilder();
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

class ApproverNominationDtoStateEnum extends EnumClass {
  /// NOT_ACTIVE: not ended or withdrawn, but the person is not now an active member of the school, so it counts for nothing until they are
  @BuiltValueEnumConst(wireName: r'SCHEDULED')
  static const ApproverNominationDtoStateEnum SCHEDULED =
      _$approverNominationDtoStateEnum_SCHEDULED;

  /// NOT_ACTIVE: not ended or withdrawn, but the person is not now an active member of the school, so it counts for nothing until they are
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const ApproverNominationDtoStateEnum ACTIVE =
      _$approverNominationDtoStateEnum_ACTIVE;

  /// NOT_ACTIVE: not ended or withdrawn, but the person is not now an active member of the school, so it counts for nothing until they are
  @BuiltValueEnumConst(wireName: r'ENDED')
  static const ApproverNominationDtoStateEnum ENDED =
      _$approverNominationDtoStateEnum_ENDED;

  /// NOT_ACTIVE: not ended or withdrawn, but the person is not now an active member of the school, so it counts for nothing until they are
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const ApproverNominationDtoStateEnum WITHDRAWN =
      _$approverNominationDtoStateEnum_WITHDRAWN;

  /// NOT_ACTIVE: not ended or withdrawn, but the person is not now an active member of the school, so it counts for nothing until they are
  @BuiltValueEnumConst(wireName: r'NOT_ACTIVE')
  static const ApproverNominationDtoStateEnum NOT_ACTIVE =
      _$approverNominationDtoStateEnum_NOT_ACTIVE;

  static Serializer<ApproverNominationDtoStateEnum> get serializer =>
      _$approverNominationDtoStateEnumSerializer;

  const ApproverNominationDtoStateEnum._(String name) : super(name);

  static BuiltSet<ApproverNominationDtoStateEnum> get values =>
      _$approverNominationDtoStateEnumValues;
  static ApproverNominationDtoStateEnum valueOf(String name) =>
      _$approverNominationDtoStateEnumValueOf(name);
}
