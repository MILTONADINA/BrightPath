//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'named_capability_grant_dto.g.dart';

/// NamedCapabilityGrantDto
///
/// Properties:
/// * [id]
/// * [capability]
/// * [personId]
/// * [personName]
/// * [grantedBy]
/// * [grantedByName]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [state]
/// * [withdrawnAt]
/// * [withdrawalReason]
@BuiltValue()
abstract class NamedCapabilityGrantDto
    implements Built<NamedCapabilityGrantDto, NamedCapabilityGrantDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'capability')
  String get capability;

  @BuiltValueField(wireName: r'person_id')
  String get personId;

  @BuiltValueField(wireName: r'person_name')
  String? get personName;

  @BuiltValueField(wireName: r'granted_by')
  String get grantedBy;

  @BuiltValueField(wireName: r'granted_by_name')
  String? get grantedByName;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  DateTime? get effectiveTo;

  @BuiltValueField(wireName: r'state')
  NamedCapabilityGrantDtoStateEnum get state;
  // enum stateEnum {  SCHEDULED,  ACTIVE,  ENDED,  WITHDRAWN,  };

  @BuiltValueField(wireName: r'withdrawn_at')
  DateTime? get withdrawnAt;

  @BuiltValueField(wireName: r'withdrawal_reason')
  String? get withdrawalReason;

  NamedCapabilityGrantDto._();

  factory NamedCapabilityGrantDto(
          [void updates(NamedCapabilityGrantDtoBuilder b)]) =
      _$NamedCapabilityGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NamedCapabilityGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NamedCapabilityGrantDto> get serializer =>
      _$NamedCapabilityGrantDtoSerializer();
}

class _$NamedCapabilityGrantDtoSerializer
    implements PrimitiveSerializer<NamedCapabilityGrantDto> {
  @override
  final Iterable<Type> types = const [
    NamedCapabilityGrantDto,
    _$NamedCapabilityGrantDto
  ];

  @override
  final String wireName = r'NamedCapabilityGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NamedCapabilityGrantDto object, {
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
    yield r'person_name';
    yield object.personName == null
        ? null
        : serializers.serialize(
            object.personName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'granted_by';
    yield serializers.serialize(
      object.grantedBy,
      specifiedType: const FullType(String),
    );
    yield r'granted_by_name';
    yield object.grantedByName == null
        ? null
        : serializers.serialize(
            object.grantedByName,
            specifiedType: const FullType.nullable(String),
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
      specifiedType: const FullType(NamedCapabilityGrantDtoStateEnum),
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
    NamedCapabilityGrantDto object, {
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
    required NamedCapabilityGrantDtoBuilder result,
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
        case r'person_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.personName = valueDes;
          break;
        case r'granted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.grantedBy = valueDes;
          break;
        case r'granted_by_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.grantedByName = valueDes;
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
            specifiedType: const FullType(NamedCapabilityGrantDtoStateEnum),
          ) as NamedCapabilityGrantDtoStateEnum;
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
  NamedCapabilityGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NamedCapabilityGrantDtoBuilder();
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

class NamedCapabilityGrantDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHEDULED')
  static const NamedCapabilityGrantDtoStateEnum SCHEDULED =
      _$namedCapabilityGrantDtoStateEnum_SCHEDULED;
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const NamedCapabilityGrantDtoStateEnum ACTIVE =
      _$namedCapabilityGrantDtoStateEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'ENDED')
  static const NamedCapabilityGrantDtoStateEnum ENDED =
      _$namedCapabilityGrantDtoStateEnum_ENDED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const NamedCapabilityGrantDtoStateEnum WITHDRAWN =
      _$namedCapabilityGrantDtoStateEnum_WITHDRAWN;

  static Serializer<NamedCapabilityGrantDtoStateEnum> get serializer =>
      _$namedCapabilityGrantDtoStateEnumSerializer;

  const NamedCapabilityGrantDtoStateEnum._(String name) : super(name);

  static BuiltSet<NamedCapabilityGrantDtoStateEnum> get values =>
      _$namedCapabilityGrantDtoStateEnumValues;
  static NamedCapabilityGrantDtoStateEnum valueOf(String name) =>
      _$namedCapabilityGrantDtoStateEnumValueOf(name);
}
