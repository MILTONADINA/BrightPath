//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/rule_limit_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'rule_version_dto.g.dart';

/// RuleVersionDto
///
/// Properties:
/// * [limits]
/// * [authority]
/// * [transitionKinds]
/// * [notation]
/// * [noticeRequired]
/// * [refundRequired]
/// * [version]
/// * [action]
/// * [effectiveFrom]
/// * [reason]
/// * [ownDraft]
/// * [recordedAt]
@BuiltValue()
abstract class RuleVersionDto
    implements Built<RuleVersionDto, RuleVersionDtoBuilder> {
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

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'action')
  String get action;

  @BuiltValueField(wireName: r'effectiveFrom')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'ownDraft')
  bool get ownDraft;

  @BuiltValueField(wireName: r'recordedAt')
  String get recordedAt;

  RuleVersionDto._();

  factory RuleVersionDto([void updates(RuleVersionDtoBuilder b)]) =
      _$RuleVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RuleVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RuleVersionDto> get serializer =>
      _$RuleVersionDtoSerializer();
}

class _$RuleVersionDtoSerializer
    implements PrimitiveSerializer<RuleVersionDto> {
  @override
  final Iterable<Type> types = const [RuleVersionDto, _$RuleVersionDto];

  @override
  final String wireName = r'RuleVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RuleVersionDto object, {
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
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(String),
    );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'ownDraft';
    yield serializers.serialize(
      object.ownDraft,
      specifiedType: const FullType(bool),
    );
    yield r'recordedAt';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RuleVersionDto object, {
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
    required RuleVersionDtoBuilder result,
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
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.action = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'ownDraft':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.ownDraft = valueDes;
          break;
        case r'recordedAt':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RuleVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RuleVersionDtoBuilder();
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
