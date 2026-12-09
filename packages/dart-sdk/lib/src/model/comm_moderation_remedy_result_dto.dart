//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_remedy_result_dto.g.dart';

/// CommModerationRemedyResultDto
///
/// Properties:
/// * [kind]
/// * [targetRef]
/// * [purpose]
/// * [result]
/// * [checkedAt]
@BuiltValue()
abstract class CommModerationRemedyResultDto
    implements
        Built<
          CommModerationRemedyResultDto,
          CommModerationRemedyResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  CommModerationRemedyResultDtoKindEnum get kind;
  // enum kindEnum {  participant_access,  message_visibility,  file_access,  recipient_relationship,  message_version,  };

  @BuiltValueField(wireName: r'target_ref')
  String get targetRef;

  @BuiltValueField(wireName: r'purpose')
  CommModerationRemedyResultDtoPurposeEnum? get purpose;
  // enum purposeEnum {  guardian_messaging,  payer_notices,  pickup_coordination,  emergency_contact,  };

  @BuiltValueField(wireName: r'result')
  CommModerationRemedyResultDtoResultEnum get result;
  // enum resultEnum {  restored,  not_restored_access_revoked,  not_restored_not_in_case,  not_restored_version_not_named,  };

  @BuiltValueField(wireName: r'checked_at')
  DateTime get checkedAt;

  CommModerationRemedyResultDto._();

  factory CommModerationRemedyResultDto([
    void updates(CommModerationRemedyResultDtoBuilder b),
  ]) = _$CommModerationRemedyResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationRemedyResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationRemedyResultDto> get serializer =>
      _$CommModerationRemedyResultDtoSerializer();
}

class _$CommModerationRemedyResultDtoSerializer
    implements PrimitiveSerializer<CommModerationRemedyResultDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationRemedyResultDto,
    _$CommModerationRemedyResultDto,
  ];

  @override
  final String wireName = r'CommModerationRemedyResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationRemedyResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(CommModerationRemedyResultDtoKindEnum),
    );
    yield r'target_ref';
    yield serializers.serialize(
      object.targetRef,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield object.purpose == null
        ? null
        : serializers.serialize(
            object.purpose,
            specifiedType: const FullType.nullable(
              CommModerationRemedyResultDtoPurposeEnum,
            ),
          );
    yield r'result';
    yield serializers.serialize(
      object.result,
      specifiedType: const FullType(CommModerationRemedyResultDtoResultEnum),
    );
    yield r'checked_at';
    yield serializers.serialize(
      object.checkedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationRemedyResultDto object, {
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
    required CommModerationRemedyResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommModerationRemedyResultDtoKindEnum,
                    ),
                  )
                  as CommModerationRemedyResultDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'target_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.targetRef = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      CommModerationRemedyResultDtoPurposeEnum,
                    ),
                  )
                  as CommModerationRemedyResultDtoPurposeEnum?;
          if (valueDes == null) continue;
          result.purpose = valueDes;
          break;
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CommModerationRemedyResultDtoResultEnum,
                    ),
                  )
                  as CommModerationRemedyResultDtoResultEnum;
          result.result = valueDes;
          break;
        case r'checked_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.checkedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommModerationRemedyResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationRemedyResultDtoBuilder();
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

class CommModerationRemedyResultDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'participant_access')
  static const CommModerationRemedyResultDtoKindEnum participantAccess =
      _$commModerationRemedyResultDtoKindEnum_participantAccess;
  @BuiltValueEnumConst(wireName: r'message_visibility')
  static const CommModerationRemedyResultDtoKindEnum messageVisibility =
      _$commModerationRemedyResultDtoKindEnum_messageVisibility;
  @BuiltValueEnumConst(wireName: r'file_access')
  static const CommModerationRemedyResultDtoKindEnum fileAccess =
      _$commModerationRemedyResultDtoKindEnum_fileAccess;
  @BuiltValueEnumConst(wireName: r'recipient_relationship')
  static const CommModerationRemedyResultDtoKindEnum recipientRelationship =
      _$commModerationRemedyResultDtoKindEnum_recipientRelationship;
  @BuiltValueEnumConst(wireName: r'message_version')
  static const CommModerationRemedyResultDtoKindEnum messageVersion =
      _$commModerationRemedyResultDtoKindEnum_messageVersion;

  static Serializer<CommModerationRemedyResultDtoKindEnum> get serializer =>
      _$commModerationRemedyResultDtoKindEnumSerializer;

  const CommModerationRemedyResultDtoKindEnum._(String name) : super(name);

  static BuiltSet<CommModerationRemedyResultDtoKindEnum> get values =>
      _$commModerationRemedyResultDtoKindEnumValues;
  static CommModerationRemedyResultDtoKindEnum valueOf(String name) =>
      _$commModerationRemedyResultDtoKindEnumValueOf(name);
}

class CommModerationRemedyResultDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'guardian_messaging')
  static const CommModerationRemedyResultDtoPurposeEnum guardianMessaging =
      _$commModerationRemedyResultDtoPurposeEnum_guardianMessaging;
  @BuiltValueEnumConst(wireName: r'payer_notices')
  static const CommModerationRemedyResultDtoPurposeEnum payerNotices =
      _$commModerationRemedyResultDtoPurposeEnum_payerNotices;
  @BuiltValueEnumConst(wireName: r'pickup_coordination')
  static const CommModerationRemedyResultDtoPurposeEnum pickupCoordination =
      _$commModerationRemedyResultDtoPurposeEnum_pickupCoordination;
  @BuiltValueEnumConst(wireName: r'emergency_contact')
  static const CommModerationRemedyResultDtoPurposeEnum emergencyContact =
      _$commModerationRemedyResultDtoPurposeEnum_emergencyContact;

  static Serializer<CommModerationRemedyResultDtoPurposeEnum> get serializer =>
      _$commModerationRemedyResultDtoPurposeEnumSerializer;

  const CommModerationRemedyResultDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CommModerationRemedyResultDtoPurposeEnum> get values =>
      _$commModerationRemedyResultDtoPurposeEnumValues;
  static CommModerationRemedyResultDtoPurposeEnum valueOf(String name) =>
      _$commModerationRemedyResultDtoPurposeEnumValueOf(name);
}

class CommModerationRemedyResultDtoResultEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'restored')
  static const CommModerationRemedyResultDtoResultEnum restored =
      _$commModerationRemedyResultDtoResultEnum_restored;
  @BuiltValueEnumConst(wireName: r'not_restored_access_revoked')
  static const CommModerationRemedyResultDtoResultEnum
  notRestoredAccessRevoked =
      _$commModerationRemedyResultDtoResultEnum_notRestoredAccessRevoked;
  @BuiltValueEnumConst(wireName: r'not_restored_not_in_case')
  static const CommModerationRemedyResultDtoResultEnum notRestoredNotInCase =
      _$commModerationRemedyResultDtoResultEnum_notRestoredNotInCase;
  @BuiltValueEnumConst(wireName: r'not_restored_version_not_named')
  static const CommModerationRemedyResultDtoResultEnum
  notRestoredVersionNotNamed =
      _$commModerationRemedyResultDtoResultEnum_notRestoredVersionNotNamed;

  static Serializer<CommModerationRemedyResultDtoResultEnum> get serializer =>
      _$commModerationRemedyResultDtoResultEnumSerializer;

  const CommModerationRemedyResultDtoResultEnum._(String name) : super(name);

  static BuiltSet<CommModerationRemedyResultDtoResultEnum> get values =>
      _$commModerationRemedyResultDtoResultEnumValues;
  static CommModerationRemedyResultDtoResultEnum valueOf(String name) =>
      _$commModerationRemedyResultDtoResultEnumValueOf(name);
}
