//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_offline_lease_revoke_dto.g.dart';

/// LmsOfflineLeaseRevokeDto
///
/// Properties:
/// * [intentId]
/// * [reason]
@BuiltValue()
abstract class LmsOfflineLeaseRevokeDto
    implements
        Built<LmsOfflineLeaseRevokeDto, LmsOfflineLeaseRevokeDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  LmsOfflineLeaseRevokeDtoReasonEnum get reason;
  // enum reasonEnum {  relationship_ended,  grant_revoked,  device_lost,  principal_switched,  policy_change,  };

  LmsOfflineLeaseRevokeDto._();

  factory LmsOfflineLeaseRevokeDto([
    void updates(LmsOfflineLeaseRevokeDtoBuilder b),
  ]) = _$LmsOfflineLeaseRevokeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsOfflineLeaseRevokeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsOfflineLeaseRevokeDto> get serializer =>
      _$LmsOfflineLeaseRevokeDtoSerializer();
}

class _$LmsOfflineLeaseRevokeDtoSerializer
    implements PrimitiveSerializer<LmsOfflineLeaseRevokeDto> {
  @override
  final Iterable<Type> types = const [
    LmsOfflineLeaseRevokeDto,
    _$LmsOfflineLeaseRevokeDto,
  ];

  @override
  final String wireName = r'LmsOfflineLeaseRevokeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsOfflineLeaseRevokeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(LmsOfflineLeaseRevokeDtoReasonEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsOfflineLeaseRevokeDto object, {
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
    required LmsOfflineLeaseRevokeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LmsOfflineLeaseRevokeDtoReasonEnum,
                    ),
                  )
                  as LmsOfflineLeaseRevokeDtoReasonEnum;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsOfflineLeaseRevokeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsOfflineLeaseRevokeDtoBuilder();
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

class LmsOfflineLeaseRevokeDtoReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'relationship_ended')
  static const LmsOfflineLeaseRevokeDtoReasonEnum relationshipEnded =
      _$lmsOfflineLeaseRevokeDtoReasonEnum_relationshipEnded;
  @BuiltValueEnumConst(wireName: r'grant_revoked')
  static const LmsOfflineLeaseRevokeDtoReasonEnum grantRevoked =
      _$lmsOfflineLeaseRevokeDtoReasonEnum_grantRevoked;
  @BuiltValueEnumConst(wireName: r'device_lost')
  static const LmsOfflineLeaseRevokeDtoReasonEnum deviceLost =
      _$lmsOfflineLeaseRevokeDtoReasonEnum_deviceLost;
  @BuiltValueEnumConst(wireName: r'principal_switched')
  static const LmsOfflineLeaseRevokeDtoReasonEnum principalSwitched =
      _$lmsOfflineLeaseRevokeDtoReasonEnum_principalSwitched;
  @BuiltValueEnumConst(wireName: r'policy_change')
  static const LmsOfflineLeaseRevokeDtoReasonEnum policyChange =
      _$lmsOfflineLeaseRevokeDtoReasonEnum_policyChange;

  static Serializer<LmsOfflineLeaseRevokeDtoReasonEnum> get serializer =>
      _$lmsOfflineLeaseRevokeDtoReasonEnumSerializer;

  const LmsOfflineLeaseRevokeDtoReasonEnum._(String name) : super(name);

  static BuiltSet<LmsOfflineLeaseRevokeDtoReasonEnum> get values =>
      _$lmsOfflineLeaseRevokeDtoReasonEnumValues;
  static LmsOfflineLeaseRevokeDtoReasonEnum valueOf(String name) =>
      _$lmsOfflineLeaseRevokeDtoReasonEnumValueOf(name);
}
