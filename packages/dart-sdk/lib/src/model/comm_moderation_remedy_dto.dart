//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_remedy_dto.g.dart';

/// CommModerationRemedyDto
///
/// Properties:
/// * [kind]
/// * [targetRef] - participant_access: the restricted party; message_visibility: a recipient user; file_access: a file record; recipient_relationship: a relationship id; message_version: a version of the reported message
/// * [purpose] - Required for recipient_relationship: the purpose rechecked
@BuiltValue()
abstract class CommModerationRemedyDto
    implements Built<CommModerationRemedyDto, CommModerationRemedyDtoBuilder> {
  @BuiltValueField(wireName: r'kind')
  CommModerationRemedyDtoKindEnum get kind;
  // enum kindEnum {  participant_access,  message_visibility,  file_access,  recipient_relationship,  message_version,  };

  /// participant_access: the restricted party; message_visibility: a recipient user; file_access: a file record; recipient_relationship: a relationship id; message_version: a version of the reported message
  @BuiltValueField(wireName: r'target_ref')
  String get targetRef;

  /// Required for recipient_relationship: the purpose rechecked
  @BuiltValueField(wireName: r'purpose')
  CommModerationRemedyDtoPurposeEnum? get purpose;
  // enum purposeEnum {  guardian_messaging,  payer_notices,  pickup_coordination,  emergency_contact,  };

  CommModerationRemedyDto._();

  factory CommModerationRemedyDto([
    void updates(CommModerationRemedyDtoBuilder b),
  ]) = _$CommModerationRemedyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationRemedyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationRemedyDto> get serializer =>
      _$CommModerationRemedyDtoSerializer();
}

class _$CommModerationRemedyDtoSerializer
    implements PrimitiveSerializer<CommModerationRemedyDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationRemedyDto,
    _$CommModerationRemedyDto,
  ];

  @override
  final String wireName = r'CommModerationRemedyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationRemedyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(CommModerationRemedyDtoKindEnum),
    );
    yield r'target_ref';
    yield serializers.serialize(
      object.targetRef,
      specifiedType: const FullType(String),
    );
    if (object.purpose != null) {
      yield r'purpose';
      yield serializers.serialize(
        object.purpose,
        specifiedType: const FullType.nullable(
          CommModerationRemedyDtoPurposeEnum,
        ),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationRemedyDto object, {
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
    required CommModerationRemedyDtoBuilder result,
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
                      CommModerationRemedyDtoKindEnum,
                    ),
                  )
                  as CommModerationRemedyDtoKindEnum;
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
                      CommModerationRemedyDtoPurposeEnum,
                    ),
                  )
                  as CommModerationRemedyDtoPurposeEnum?;
          if (valueDes == null) continue;
          result.purpose = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CommModerationRemedyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationRemedyDtoBuilder();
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

class CommModerationRemedyDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'participant_access')
  static const CommModerationRemedyDtoKindEnum participantAccess =
      _$commModerationRemedyDtoKindEnum_participantAccess;
  @BuiltValueEnumConst(wireName: r'message_visibility')
  static const CommModerationRemedyDtoKindEnum messageVisibility =
      _$commModerationRemedyDtoKindEnum_messageVisibility;
  @BuiltValueEnumConst(wireName: r'file_access')
  static const CommModerationRemedyDtoKindEnum fileAccess =
      _$commModerationRemedyDtoKindEnum_fileAccess;
  @BuiltValueEnumConst(wireName: r'recipient_relationship')
  static const CommModerationRemedyDtoKindEnum recipientRelationship =
      _$commModerationRemedyDtoKindEnum_recipientRelationship;
  @BuiltValueEnumConst(wireName: r'message_version')
  static const CommModerationRemedyDtoKindEnum messageVersion =
      _$commModerationRemedyDtoKindEnum_messageVersion;

  static Serializer<CommModerationRemedyDtoKindEnum> get serializer =>
      _$commModerationRemedyDtoKindEnumSerializer;

  const CommModerationRemedyDtoKindEnum._(String name) : super(name);

  static BuiltSet<CommModerationRemedyDtoKindEnum> get values =>
      _$commModerationRemedyDtoKindEnumValues;
  static CommModerationRemedyDtoKindEnum valueOf(String name) =>
      _$commModerationRemedyDtoKindEnumValueOf(name);
}

class CommModerationRemedyDtoPurposeEnum extends EnumClass {
  /// Required for recipient_relationship: the purpose rechecked
  @BuiltValueEnumConst(wireName: r'guardian_messaging')
  static const CommModerationRemedyDtoPurposeEnum guardianMessaging =
      _$commModerationRemedyDtoPurposeEnum_guardianMessaging;

  /// Required for recipient_relationship: the purpose rechecked
  @BuiltValueEnumConst(wireName: r'payer_notices')
  static const CommModerationRemedyDtoPurposeEnum payerNotices =
      _$commModerationRemedyDtoPurposeEnum_payerNotices;

  /// Required for recipient_relationship: the purpose rechecked
  @BuiltValueEnumConst(wireName: r'pickup_coordination')
  static const CommModerationRemedyDtoPurposeEnum pickupCoordination =
      _$commModerationRemedyDtoPurposeEnum_pickupCoordination;

  /// Required for recipient_relationship: the purpose rechecked
  @BuiltValueEnumConst(wireName: r'emergency_contact')
  static const CommModerationRemedyDtoPurposeEnum emergencyContact =
      _$commModerationRemedyDtoPurposeEnum_emergencyContact;

  static Serializer<CommModerationRemedyDtoPurposeEnum> get serializer =>
      _$commModerationRemedyDtoPurposeEnumSerializer;

  const CommModerationRemedyDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CommModerationRemedyDtoPurposeEnum> get values =>
      _$commModerationRemedyDtoPurposeEnumValues;
  static CommModerationRemedyDtoPurposeEnum valueOf(String name) =>
      _$commModerationRemedyDtoPurposeEnumValueOf(name);
}
