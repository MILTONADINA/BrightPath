//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_moderation_remedy_target_dto.g.dart';

/// CommModerationRemedyTargetDto
///
/// Properties:
/// * [kind]
/// * [targetRef] - Value of the remedy target_ref
/// * [label] - A position in the case; never a person or file name
/// * [purpose] - Set for recipient_relationship only
@BuiltValue()
abstract class CommModerationRemedyTargetDto
    implements
        Built<CommModerationRemedyTargetDto,
            CommModerationRemedyTargetDtoBuilder> {
  @BuiltValueField(wireName: r'kind')
  CommModerationRemedyTargetDtoKindEnum get kind;
  // enum kindEnum {  participant_access,  message_visibility,  file_access,  recipient_relationship,  };

  /// Value of the remedy target_ref
  @BuiltValueField(wireName: r'target_ref')
  String get targetRef;

  /// A position in the case; never a person or file name
  @BuiltValueField(wireName: r'label')
  String get label;

  /// Set for recipient_relationship only
  @BuiltValueField(wireName: r'purpose')
  CommModerationRemedyTargetDtoPurposeEnum? get purpose;
  // enum purposeEnum {  guardian_messaging,  payer_notices,  pickup_coordination,  emergency_contact,  };

  CommModerationRemedyTargetDto._();

  factory CommModerationRemedyTargetDto(
          [void updates(CommModerationRemedyTargetDtoBuilder b)]) =
      _$CommModerationRemedyTargetDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommModerationRemedyTargetDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommModerationRemedyTargetDto> get serializer =>
      _$CommModerationRemedyTargetDtoSerializer();
}

class _$CommModerationRemedyTargetDtoSerializer
    implements PrimitiveSerializer<CommModerationRemedyTargetDto> {
  @override
  final Iterable<Type> types = const [
    CommModerationRemedyTargetDto,
    _$CommModerationRemedyTargetDto
  ];

  @override
  final String wireName = r'CommModerationRemedyTargetDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommModerationRemedyTargetDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(CommModerationRemedyTargetDtoKindEnum),
    );
    yield r'target_ref';
    yield serializers.serialize(
      object.targetRef,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield object.purpose == null
        ? null
        : serializers.serialize(
            object.purpose,
            specifiedType: const FullType.nullable(
                CommModerationRemedyTargetDtoPurposeEnum),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommModerationRemedyTargetDto object, {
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
    required CommModerationRemedyTargetDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(CommModerationRemedyTargetDtoKindEnum),
          ) as CommModerationRemedyTargetDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'target_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.targetRef = valueDes;
          break;
        case r'label':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.label = valueDes;
          break;
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(
                CommModerationRemedyTargetDtoPurposeEnum),
          ) as CommModerationRemedyTargetDtoPurposeEnum?;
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
  CommModerationRemedyTargetDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommModerationRemedyTargetDtoBuilder();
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

class CommModerationRemedyTargetDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'participant_access')
  static const CommModerationRemedyTargetDtoKindEnum participantAccess =
      _$commModerationRemedyTargetDtoKindEnum_participantAccess;
  @BuiltValueEnumConst(wireName: r'message_visibility')
  static const CommModerationRemedyTargetDtoKindEnum messageVisibility =
      _$commModerationRemedyTargetDtoKindEnum_messageVisibility;
  @BuiltValueEnumConst(wireName: r'file_access')
  static const CommModerationRemedyTargetDtoKindEnum fileAccess =
      _$commModerationRemedyTargetDtoKindEnum_fileAccess;
  @BuiltValueEnumConst(wireName: r'recipient_relationship')
  static const CommModerationRemedyTargetDtoKindEnum recipientRelationship =
      _$commModerationRemedyTargetDtoKindEnum_recipientRelationship;

  static Serializer<CommModerationRemedyTargetDtoKindEnum> get serializer =>
      _$commModerationRemedyTargetDtoKindEnumSerializer;

  const CommModerationRemedyTargetDtoKindEnum._(String name) : super(name);

  static BuiltSet<CommModerationRemedyTargetDtoKindEnum> get values =>
      _$commModerationRemedyTargetDtoKindEnumValues;
  static CommModerationRemedyTargetDtoKindEnum valueOf(String name) =>
      _$commModerationRemedyTargetDtoKindEnumValueOf(name);
}

class CommModerationRemedyTargetDtoPurposeEnum extends EnumClass {
  /// Set for recipient_relationship only
  @BuiltValueEnumConst(wireName: r'guardian_messaging')
  static const CommModerationRemedyTargetDtoPurposeEnum guardianMessaging =
      _$commModerationRemedyTargetDtoPurposeEnum_guardianMessaging;

  /// Set for recipient_relationship only
  @BuiltValueEnumConst(wireName: r'payer_notices')
  static const CommModerationRemedyTargetDtoPurposeEnum payerNotices =
      _$commModerationRemedyTargetDtoPurposeEnum_payerNotices;

  /// Set for recipient_relationship only
  @BuiltValueEnumConst(wireName: r'pickup_coordination')
  static const CommModerationRemedyTargetDtoPurposeEnum pickupCoordination =
      _$commModerationRemedyTargetDtoPurposeEnum_pickupCoordination;

  /// Set for recipient_relationship only
  @BuiltValueEnumConst(wireName: r'emergency_contact')
  static const CommModerationRemedyTargetDtoPurposeEnum emergencyContact =
      _$commModerationRemedyTargetDtoPurposeEnum_emergencyContact;

  static Serializer<CommModerationRemedyTargetDtoPurposeEnum> get serializer =>
      _$commModerationRemedyTargetDtoPurposeEnumSerializer;

  const CommModerationRemedyTargetDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<CommModerationRemedyTargetDtoPurposeEnum> get values =>
      _$commModerationRemedyTargetDtoPurposeEnumValues;
  static CommModerationRemedyTargetDtoPurposeEnum valueOf(String name) =>
      _$commModerationRemedyTargetDtoPurposeEnumValueOf(name);
}
