//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'registration_policy_decision_dto.g.dart';

/// RegistrationPolicyDecisionDto
///
/// Properties:
/// * [organizationId]
/// * [programmeKey]
/// * [baseId]
/// * [draftId]
/// * [intentId]
/// * [reason]
/// * [evidence]
@BuiltValue()
abstract class RegistrationPolicyDecisionDto
    implements
        Built<RegistrationPolicyDecisionDto,
            RegistrationPolicyDecisionDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'programme_key')
  String get programmeKey;

  @BuiltValueField(wireName: r'base_id')
  String? get baseId;

  @BuiltValueField(wireName: r'draft_id')
  String get draftId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'evidence')
  BuiltList<String> get evidence;

  RegistrationPolicyDecisionDto._();

  factory RegistrationPolicyDecisionDto(
          [void updates(RegistrationPolicyDecisionDtoBuilder b)]) =
      _$RegistrationPolicyDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RegistrationPolicyDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RegistrationPolicyDecisionDto> get serializer =>
      _$RegistrationPolicyDecisionDtoSerializer();
}

class _$RegistrationPolicyDecisionDtoSerializer
    implements PrimitiveSerializer<RegistrationPolicyDecisionDto> {
  @override
  final Iterable<Type> types = const [
    RegistrationPolicyDecisionDto,
    _$RegistrationPolicyDecisionDto
  ];

  @override
  final String wireName = r'RegistrationPolicyDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RegistrationPolicyDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'programme_key';
    yield serializers.serialize(
      object.programmeKey,
      specifiedType: const FullType(String),
    );
    if (object.baseId != null) {
      yield r'base_id';
      yield serializers.serialize(
        object.baseId,
        specifiedType: const FullType.nullable(String),
      );
    }
    yield r'draft_id';
    yield serializers.serialize(
      object.draftId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'evidence';
    yield serializers.serialize(
      object.evidence,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RegistrationPolicyDecisionDto object, {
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
    required RegistrationPolicyDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'programme_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.programmeKey = valueDes;
          break;
        case r'base_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.baseId = valueDes;
          break;
        case r'draft_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(String)]),
          ) as BuiltList<String>;
          result.evidence.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RegistrationPolicyDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RegistrationPolicyDecisionDtoBuilder();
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
