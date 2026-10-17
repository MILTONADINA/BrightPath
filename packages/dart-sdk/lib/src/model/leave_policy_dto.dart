//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/leave_type_rule_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'leave_policy_dto.g.dart';

/// LeavePolicyDto
///
/// Properties:
/// * [organizationId] - Leaf school the policy applies to
/// * [expectedVersion] - Latest policy version the caller saw (0 if none)
/// * [effectiveFrom] - First effective day
/// * [leaveTypes]
/// * [authorityRef] - Reference to the signed employer policy
/// * [intentId] - Client-generated intent id: a retry of the same intent returns the committed result
@BuiltValue()
abstract class LeavePolicyDto
    implements Built<LeavePolicyDto, LeavePolicyDtoBuilder> {
  /// Leaf school the policy applies to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Latest policy version the caller saw (0 if none)
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  /// First effective day
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  @BuiltValueField(wireName: r'leave_types')
  BuiltList<LeaveTypeRuleDto> get leaveTypes;

  /// Reference to the signed employer policy
  @BuiltValueField(wireName: r'authority_ref')
  String get authorityRef;

  /// Client-generated intent id: a retry of the same intent returns the committed result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  LeavePolicyDto._();

  factory LeavePolicyDto([void updates(LeavePolicyDtoBuilder b)]) =
      _$LeavePolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LeavePolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LeavePolicyDto> get serializer =>
      _$LeavePolicyDtoSerializer();
}

class _$LeavePolicyDtoSerializer
    implements PrimitiveSerializer<LeavePolicyDto> {
  @override
  final Iterable<Type> types = const [LeavePolicyDto, _$LeavePolicyDto];

  @override
  final String wireName = r'LeavePolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LeavePolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    yield r'leave_types';
    yield serializers.serialize(
      object.leaveTypes,
      specifiedType: const FullType(BuiltList, [FullType(LeaveTypeRuleDto)]),
    );
    yield r'authority_ref';
    yield serializers.serialize(
      object.authorityRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LeavePolicyDto object, {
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
    required LeavePolicyDtoBuilder result,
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
        case r'expected_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.expectedVersion = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        case r'leave_types':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(LeaveTypeRuleDto),
            ]),
          ) as BuiltList<LeaveTypeRuleDto>;
          result.leaveTypes.replace(valueDes);
          break;
        case r'authority_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.authorityRef = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LeavePolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LeavePolicyDtoBuilder();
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
