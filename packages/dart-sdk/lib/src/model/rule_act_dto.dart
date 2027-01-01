//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/rule_limit_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'rule_act_dto.g.dart';

/// RuleActDto
///
/// Properties:
/// * [limits]
/// * [authority]
/// * [transitionKinds]
/// * [notation]
/// * [noticeRequired]
/// * [refundRequired]
/// * [schoolId]
/// * [intentId]
/// * [baseVersion]
/// * [action]
/// * [reason]
/// * [effectiveFrom]
@BuiltValue()
abstract class RuleActDto implements Built<RuleActDto, RuleActDtoBuilder> {
  @BuiltValueField(wireName: r'limits')
  BuiltList<RuleLimitDto>? get limits;

  @BuiltValueField(wireName: r'authority')
  String? get authority;

  @BuiltValueField(wireName: r'transitionKinds')
  BuiltList<String>? get transitionKinds;

  @BuiltValueField(wireName: r'notation')
  String? get notation;

  @BuiltValueField(wireName: r'noticeRequired')
  bool? get noticeRequired;

  @BuiltValueField(wireName: r'refundRequired')
  bool? get refundRequired;

  @BuiltValueField(wireName: r'schoolId')
  String get schoolId;

  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  @BuiltValueField(wireName: r'baseVersion')
  num get baseVersion;

  @BuiltValueField(wireName: r'action')
  RuleActDtoActionEnum get action;
  // enum actionEnum {  draft,  publish,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'effectiveFrom')
  String? get effectiveFrom;

  RuleActDto._();

  factory RuleActDto([void updates(RuleActDtoBuilder b)]) = _$RuleActDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RuleActDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RuleActDto> get serializer => _$RuleActDtoSerializer();
}

class _$RuleActDtoSerializer implements PrimitiveSerializer<RuleActDto> {
  @override
  final Iterable<Type> types = const [RuleActDto, _$RuleActDto];

  @override
  final String wireName = r'RuleActDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RuleActDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.limits != null) {
      yield r'limits';
      yield serializers.serialize(
        object.limits,
        specifiedType: const FullType(BuiltList, [FullType(RuleLimitDto)]),
      );
    }
    if (object.authority != null) {
      yield r'authority';
      yield serializers.serialize(
        object.authority,
        specifiedType: const FullType(String),
      );
    }
    if (object.transitionKinds != null) {
      yield r'transitionKinds';
      yield serializers.serialize(
        object.transitionKinds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.notation != null) {
      yield r'notation';
      yield serializers.serialize(
        object.notation,
        specifiedType: const FullType(String),
      );
    }
    if (object.noticeRequired != null) {
      yield r'noticeRequired';
      yield serializers.serialize(
        object.noticeRequired,
        specifiedType: const FullType(bool),
      );
    }
    if (object.refundRequired != null) {
      yield r'refundRequired';
      yield serializers.serialize(
        object.refundRequired,
        specifiedType: const FullType(bool),
      );
    }
    yield r'schoolId';
    yield serializers.serialize(
      object.schoolId,
      specifiedType: const FullType(String),
    );
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'baseVersion';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(RuleActDtoActionEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.effectiveFrom != null) {
      yield r'effectiveFrom';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    RuleActDto object, {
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
    required RuleActDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'limits':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(RuleLimitDto)]),
          ) as BuiltList<RuleLimitDto>;
          result.limits.replace(valueDes);
          break;
        case r'authority':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.authority = valueDes;
          break;
        case r'transitionKinds':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.transitionKinds.replace(valueDes);
          break;
        case r'notation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.notation = valueDes;
          break;
        case r'noticeRequired':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.noticeRequired = valueDes;
          break;
        case r'refundRequired':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.refundRequired = valueDes;
          break;
        case r'schoolId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.schoolId = valueDes;
          break;
        case r'intentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'baseVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RuleActDtoActionEnum),
          ) as RuleActDtoActionEnum;
          result.action = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RuleActDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RuleActDtoBuilder();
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

class RuleActDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const RuleActDtoActionEnum draft = _$ruleActDtoActionEnum_draft;
  @BuiltValueEnumConst(wireName: r'publish')
  static const RuleActDtoActionEnum publish = _$ruleActDtoActionEnum_publish;

  static Serializer<RuleActDtoActionEnum> get serializer =>
      _$ruleActDtoActionEnumSerializer;

  const RuleActDtoActionEnum._(String name) : super(name);

  static BuiltSet<RuleActDtoActionEnum> get values =>
      _$ruleActDtoActionEnumValues;
  static RuleActDtoActionEnum valueOf(String name) =>
      _$ruleActDtoActionEnumValueOf(name);
}
