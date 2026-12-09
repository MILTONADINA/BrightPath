//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_registration_load_consequence_dto.dart';
import 'package:brightpath_api/src/model/tertiary_registration_late_override_result_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_registration_transition_result_dto.g.dart';

/// TertiaryRegistrationTransitionResultDto
///
/// Properties:
/// * [status]
/// * [transitionId] - Stable transition identity; a retry returns the same one
/// * [kind]
/// * [offeringId]
/// * [targetOfferingId]
/// * [membershipVersion] - Registration version after the transition
/// * [lateOverride]
/// * [loadConsequence] - Revalidated load consequence when the transition applied; null on a replay
@BuiltValue()
abstract class TertiaryRegistrationTransitionResultDto
    implements
        Built<
          TertiaryRegistrationTransitionResultDto,
          TertiaryRegistrationTransitionResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'status')
  TertiaryRegistrationTransitionResultDtoStatusEnum get status;
  // enum statusEnum {  applied,  replayed,  };

  /// Stable transition identity; a retry returns the same one
  @BuiltValueField(wireName: r'transition_id')
  String get transitionId;

  @BuiltValueField(wireName: r'kind')
  TertiaryRegistrationTransitionResultDtoKindEnum get kind;
  // enum kindEnum {  add,  correct,  drop,  swap,  withdraw,  };

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'target_offering_id')
  String? get targetOfferingId;

  /// Registration version after the transition
  @BuiltValueField(wireName: r'membership_version')
  num get membershipVersion;

  @BuiltValueField(wireName: r'late_override')
  TertiaryRegistrationLateOverrideResultDto? get lateOverride;

  /// Revalidated load consequence when the transition applied; null on a replay
  @BuiltValueField(wireName: r'load_consequence')
  BuiltList<TertiaryRegistrationLoadConsequenceDto>? get loadConsequence;

  TertiaryRegistrationTransitionResultDto._();

  factory TertiaryRegistrationTransitionResultDto([
    void updates(TertiaryRegistrationTransitionResultDtoBuilder b),
  ]) = _$TertiaryRegistrationTransitionResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRegistrationTransitionResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRegistrationTransitionResultDto> get serializer =>
      _$TertiaryRegistrationTransitionResultDtoSerializer();
}

class _$TertiaryRegistrationTransitionResultDtoSerializer
    implements PrimitiveSerializer<TertiaryRegistrationTransitionResultDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRegistrationTransitionResultDto,
    _$TertiaryRegistrationTransitionResultDto,
  ];

  @override
  final String wireName = r'TertiaryRegistrationTransitionResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRegistrationTransitionResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        TertiaryRegistrationTransitionResultDtoStatusEnum,
      ),
    );
    yield r'transition_id';
    yield serializers.serialize(
      object.transitionId,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(
        TertiaryRegistrationTransitionResultDtoKindEnum,
      ),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'target_offering_id';
    yield object.targetOfferingId == null
        ? null
        : serializers.serialize(
            object.targetOfferingId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'membership_version';
    yield serializers.serialize(
      object.membershipVersion,
      specifiedType: const FullType(num),
    );
    yield r'late_override';
    yield object.lateOverride == null
        ? null
        : serializers.serialize(
            object.lateOverride,
            specifiedType: const FullType.nullable(
              TertiaryRegistrationLateOverrideResultDto,
            ),
          );
    yield r'load_consequence';
    yield object.loadConsequence == null
        ? null
        : serializers.serialize(
            object.loadConsequence,
            specifiedType: const FullType.nullable(BuiltList, [
              FullType(TertiaryRegistrationLoadConsequenceDto),
            ]),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRegistrationTransitionResultDto object, {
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
    required TertiaryRegistrationTransitionResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRegistrationTransitionResultDtoStatusEnum,
                    ),
                  )
                  as TertiaryRegistrationTransitionResultDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'transition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.transitionId = valueDes;
          break;
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRegistrationTransitionResultDtoKindEnum,
                    ),
                  )
                  as TertiaryRegistrationTransitionResultDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'target_offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.targetOfferingId = valueDes;
          break;
        case r'membership_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.membershipVersion = valueDes;
          break;
        case r'late_override':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      TertiaryRegistrationLateOverrideResultDto,
                    ),
                  )
                  as TertiaryRegistrationLateOverrideResultDto?;
          if (valueDes == null) continue;
          result.lateOverride.replace(valueDes);
          break;
        case r'load_consequence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(BuiltList, [
                      FullType(TertiaryRegistrationLoadConsequenceDto),
                    ]),
                  )
                  as BuiltList<TertiaryRegistrationLoadConsequenceDto>?;
          if (valueDes == null) continue;
          result.loadConsequence.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRegistrationTransitionResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRegistrationTransitionResultDtoBuilder();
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

class TertiaryRegistrationTransitionResultDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'applied')
  static const TertiaryRegistrationTransitionResultDtoStatusEnum applied =
      _$tertiaryRegistrationTransitionResultDtoStatusEnum_applied;
  @BuiltValueEnumConst(wireName: r'replayed')
  static const TertiaryRegistrationTransitionResultDtoStatusEnum replayed =
      _$tertiaryRegistrationTransitionResultDtoStatusEnum_replayed;

  static Serializer<TertiaryRegistrationTransitionResultDtoStatusEnum>
  get serializer =>
      _$tertiaryRegistrationTransitionResultDtoStatusEnumSerializer;

  const TertiaryRegistrationTransitionResultDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryRegistrationTransitionResultDtoStatusEnum>
  get values => _$tertiaryRegistrationTransitionResultDtoStatusEnumValues;
  static TertiaryRegistrationTransitionResultDtoStatusEnum valueOf(
    String name,
  ) => _$tertiaryRegistrationTransitionResultDtoStatusEnumValueOf(name);
}

class TertiaryRegistrationTransitionResultDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'add')
  static const TertiaryRegistrationTransitionResultDtoKindEnum add =
      _$tertiaryRegistrationTransitionResultDtoKindEnum_add;
  @BuiltValueEnumConst(wireName: r'correct')
  static const TertiaryRegistrationTransitionResultDtoKindEnum correct =
      _$tertiaryRegistrationTransitionResultDtoKindEnum_correct;
  @BuiltValueEnumConst(wireName: r'drop')
  static const TertiaryRegistrationTransitionResultDtoKindEnum drop =
      _$tertiaryRegistrationTransitionResultDtoKindEnum_drop;
  @BuiltValueEnumConst(wireName: r'swap')
  static const TertiaryRegistrationTransitionResultDtoKindEnum swap =
      _$tertiaryRegistrationTransitionResultDtoKindEnum_swap;
  @BuiltValueEnumConst(wireName: r'withdraw')
  static const TertiaryRegistrationTransitionResultDtoKindEnum withdraw =
      _$tertiaryRegistrationTransitionResultDtoKindEnum_withdraw;

  static Serializer<TertiaryRegistrationTransitionResultDtoKindEnum>
  get serializer => _$tertiaryRegistrationTransitionResultDtoKindEnumSerializer;

  const TertiaryRegistrationTransitionResultDtoKindEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryRegistrationTransitionResultDtoKindEnum> get values =>
      _$tertiaryRegistrationTransitionResultDtoKindEnumValues;
  static TertiaryRegistrationTransitionResultDtoKindEnum valueOf(String name) =>
      _$tertiaryRegistrationTransitionResultDtoKindEnumValueOf(name);
}
