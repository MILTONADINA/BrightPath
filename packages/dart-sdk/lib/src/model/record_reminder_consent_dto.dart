//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_reminder_consent_dto.g.dart';

/// RecordReminderConsentDto
///
/// Properties:
/// * [intentId] - Idempotency key
/// * [organizationId] - School (ADR-006 leaf) the recipient belongs to
/// * [recipientUserId] - Recipient user who gives or withdraws consent
/// * [purpose] - Purpose the consent covers
/// * [active] - true grants consent; false withdraws it
@BuiltValue()
abstract class RecordReminderConsentDto
    implements
        Built<RecordReminderConsentDto, RecordReminderConsentDtoBuilder> {
  /// Idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School (ADR-006 leaf) the recipient belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Recipient user who gives or withdraws consent
  @BuiltValueField(wireName: r'recipient_user_id')
  String get recipientUserId;

  /// Purpose the consent covers
  @BuiltValueField(wireName: r'purpose')
  RecordReminderConsentDtoPurposeEnum get purpose;
  // enum purposeEnum {  reminder,  other,  };

  /// true grants consent; false withdraws it
  @BuiltValueField(wireName: r'active')
  bool get active;

  RecordReminderConsentDto._();

  factory RecordReminderConsentDto([
    void updates(RecordReminderConsentDtoBuilder b),
  ]) = _$RecordReminderConsentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordReminderConsentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordReminderConsentDto> get serializer =>
      _$RecordReminderConsentDtoSerializer();
}

class _$RecordReminderConsentDtoSerializer
    implements PrimitiveSerializer<RecordReminderConsentDto> {
  @override
  final Iterable<Type> types = const [
    RecordReminderConsentDto,
    _$RecordReminderConsentDto,
  ];

  @override
  final String wireName = r'RecordReminderConsentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordReminderConsentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'recipient_user_id';
    yield serializers.serialize(
      object.recipientUserId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(RecordReminderConsentDtoPurposeEnum),
    );
    yield r'active';
    yield serializers.serialize(
      object.active,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordReminderConsentDto object, {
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
    required RecordReminderConsentDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'recipient_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientUserId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecordReminderConsentDtoPurposeEnum,
                    ),
                  )
                  as RecordReminderConsentDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.active = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordReminderConsentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordReminderConsentDtoBuilder();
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

class RecordReminderConsentDtoPurposeEnum extends EnumClass {
  /// Purpose the consent covers
  @BuiltValueEnumConst(wireName: r'reminder')
  static const RecordReminderConsentDtoPurposeEnum reminder =
      _$recordReminderConsentDtoPurposeEnum_reminder;

  /// Purpose the consent covers
  @BuiltValueEnumConst(wireName: r'other')
  static const RecordReminderConsentDtoPurposeEnum other =
      _$recordReminderConsentDtoPurposeEnum_other;

  static Serializer<RecordReminderConsentDtoPurposeEnum> get serializer =>
      _$recordReminderConsentDtoPurposeEnumSerializer;

  const RecordReminderConsentDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<RecordReminderConsentDtoPurposeEnum> get values =>
      _$recordReminderConsentDtoPurposeEnumValues;
  static RecordReminderConsentDtoPurposeEnum valueOf(String name) =>
      _$recordReminderConsentDtoPurposeEnumValueOf(name);
}
