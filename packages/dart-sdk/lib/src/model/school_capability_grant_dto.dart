//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_capability_grant_dto.g.dart';

/// SchoolCapabilityGrantDto
///
/// Properties:
/// * [id]
/// * [capability]
/// * [personId]
/// * [grantedBy]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [mfaCondition]
/// * [state]
/// * [withdrawnAt]
/// * [withdrawalReason]
@BuiltValue()
abstract class SchoolCapabilityGrantDto
    implements
        Built<SchoolCapabilityGrantDto, SchoolCapabilityGrantDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'capability')
  String get capability;

  @BuiltValueField(wireName: r'person_id')
  String get personId;

  @BuiltValueField(wireName: r'granted_by')
  String get grantedBy;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'mfa_condition')
  SchoolCapabilityGrantDtoMfaConditionEnum get mfaCondition;
  // enum mfaConditionEnum {  NONE,  REQUIRED,  };

  @BuiltValueField(wireName: r'state')
  SchoolCapabilityGrantDtoStateEnum get state;
  // enum stateEnum {  SCHEDULED,  ACTIVE,  ENDED,  WITHDRAWN,  };

  @BuiltValueField(wireName: r'withdrawn_at')
  DateTime? get withdrawnAt;

  @BuiltValueField(wireName: r'withdrawal_reason')
  String? get withdrawalReason;

  SchoolCapabilityGrantDto._();

  factory SchoolCapabilityGrantDto(
          [void updates(SchoolCapabilityGrantDtoBuilder b)]) =
      _$SchoolCapabilityGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolCapabilityGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolCapabilityGrantDto> get serializer =>
      _$SchoolCapabilityGrantDtoSerializer();
}

class _$SchoolCapabilityGrantDtoSerializer
    implements PrimitiveSerializer<SchoolCapabilityGrantDto> {
  @override
  final Iterable<Type> types = const [
    SchoolCapabilityGrantDto,
    _$SchoolCapabilityGrantDto
  ];

  @override
  final String wireName = r'SchoolCapabilityGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolCapabilityGrantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'capability';
    yield serializers.serialize(
      object.capability,
      specifiedType: const FullType(String),
    );
    yield r'person_id';
    yield serializers.serialize(
      object.personId,
      specifiedType: const FullType(String),
    );
    yield r'granted_by';
    yield serializers.serialize(
      object.grantedBy,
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
    yield r'mfa_condition';
    yield serializers.serialize(
      object.mfaCondition,
      specifiedType: const FullType(SchoolCapabilityGrantDtoMfaConditionEnum),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(SchoolCapabilityGrantDtoStateEnum),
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
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolCapabilityGrantDto object, {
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
    required SchoolCapabilityGrantDtoBuilder result,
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
        case r'capability':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.capability = valueDes;
          break;
        case r'person_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.personId = valueDes;
          break;
        case r'granted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.grantedBy = valueDes;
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
        case r'mfa_condition':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(SchoolCapabilityGrantDtoMfaConditionEnum),
          ) as SchoolCapabilityGrantDtoMfaConditionEnum;
          result.mfaCondition = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(SchoolCapabilityGrantDtoStateEnum),
          ) as SchoolCapabilityGrantDtoStateEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolCapabilityGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolCapabilityGrantDtoBuilder();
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

class SchoolCapabilityGrantDtoMfaConditionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NONE')
  static const SchoolCapabilityGrantDtoMfaConditionEnum NONE =
      _$schoolCapabilityGrantDtoMfaConditionEnum_NONE;
  @BuiltValueEnumConst(wireName: r'REQUIRED')
  static const SchoolCapabilityGrantDtoMfaConditionEnum REQUIRED =
      _$schoolCapabilityGrantDtoMfaConditionEnum_REQUIRED;

  static Serializer<SchoolCapabilityGrantDtoMfaConditionEnum> get serializer =>
      _$schoolCapabilityGrantDtoMfaConditionEnumSerializer;

  const SchoolCapabilityGrantDtoMfaConditionEnum._(String name) : super(name);

  static BuiltSet<SchoolCapabilityGrantDtoMfaConditionEnum> get values =>
      _$schoolCapabilityGrantDtoMfaConditionEnumValues;
  static SchoolCapabilityGrantDtoMfaConditionEnum valueOf(String name) =>
      _$schoolCapabilityGrantDtoMfaConditionEnumValueOf(name);
}

class SchoolCapabilityGrantDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHEDULED')
  static const SchoolCapabilityGrantDtoStateEnum SCHEDULED =
      _$schoolCapabilityGrantDtoStateEnum_SCHEDULED;
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const SchoolCapabilityGrantDtoStateEnum ACTIVE =
      _$schoolCapabilityGrantDtoStateEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'ENDED')
  static const SchoolCapabilityGrantDtoStateEnum ENDED =
      _$schoolCapabilityGrantDtoStateEnum_ENDED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const SchoolCapabilityGrantDtoStateEnum WITHDRAWN =
      _$schoolCapabilityGrantDtoStateEnum_WITHDRAWN;

  static Serializer<SchoolCapabilityGrantDtoStateEnum> get serializer =>
      _$schoolCapabilityGrantDtoStateEnumSerializer;

  const SchoolCapabilityGrantDtoStateEnum._(String name) : super(name);

  static BuiltSet<SchoolCapabilityGrantDtoStateEnum> get values =>
      _$schoolCapabilityGrantDtoStateEnumValues;
  static SchoolCapabilityGrantDtoStateEnum valueOf(String name) =>
      _$schoolCapabilityGrantDtoStateEnumValueOf(name);
}
