//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'institution_model_thank_you_message_dto.g.dart';

/// InstitutionModelThankYouMessageDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [subjectId]
/// * [queuedRecipientId]
/// * [purposeId]
/// * [channel]
/// * [bodyFields]
/// * [necessityApproved]
/// * [deliveryMode]
/// * [claimsProviderConfirmation]
/// * [status]
/// * [refusal]
/// * [sandboxReceiptRef]
/// * [intentId]
/// * [intentDigest]
/// * [createdBy]
/// * [createdAt]
/// * [dispatchedAt]
@BuiltValue()
abstract class InstitutionModelThankYouMessageDto
    implements
        Built<
          InstitutionModelThankYouMessageDto,
          InstitutionModelThankYouMessageDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'queued_recipient_id')
  String get queuedRecipientId;

  @BuiltValueField(wireName: r'purpose_id')
  String get purposeId;

  @BuiltValueField(wireName: r'channel')
  String get channel;

  @BuiltValueField(wireName: r'body_fields')
  BuiltList<String> get bodyFields;

  @BuiltValueField(wireName: r'necessity_approved')
  bool get necessityApproved;

  @BuiltValueField(wireName: r'delivery_mode')
  InstitutionModelThankYouMessageDtoDeliveryModeEnum get deliveryMode;
  // enum deliveryModeEnum {  provider,  manual_receipt,  };

  @BuiltValueField(wireName: r'claims_provider_confirmation')
  bool get claimsProviderConfirmation;

  @BuiltValueField(wireName: r'status')
  InstitutionModelThankYouMessageDtoStatusEnum get status;
  // enum statusEnum {  queued,  refused,  sent_sandbox,  recorded_manual,  };

  @BuiltValueField(wireName: r'refusal')
  String? get refusal;

  @BuiltValueField(wireName: r'sandbox_receipt_ref')
  String? get sandboxReceiptRef;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'intent_digest')
  String get intentDigest;

  @BuiltValueField(wireName: r'created_by')
  String get createdBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'dispatched_at')
  DateTime? get dispatchedAt;

  InstitutionModelThankYouMessageDto._();

  factory InstitutionModelThankYouMessageDto([
    void updates(InstitutionModelThankYouMessageDtoBuilder b),
  ]) = _$InstitutionModelThankYouMessageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(InstitutionModelThankYouMessageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<InstitutionModelThankYouMessageDto> get serializer =>
      _$InstitutionModelThankYouMessageDtoSerializer();
}

class _$InstitutionModelThankYouMessageDtoSerializer
    implements PrimitiveSerializer<InstitutionModelThankYouMessageDto> {
  @override
  final Iterable<Type> types = const [
    InstitutionModelThankYouMessageDto,
    _$InstitutionModelThankYouMessageDto,
  ];

  @override
  final String wireName = r'InstitutionModelThankYouMessageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    InstitutionModelThankYouMessageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    yield r'queued_recipient_id';
    yield serializers.serialize(
      object.queuedRecipientId,
      specifiedType: const FullType(String),
    );
    yield r'purpose_id';
    yield serializers.serialize(
      object.purposeId,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
    yield r'body_fields';
    yield serializers.serialize(
      object.bodyFields,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'necessity_approved';
    yield serializers.serialize(
      object.necessityApproved,
      specifiedType: const FullType(bool),
    );
    yield r'delivery_mode';
    yield serializers.serialize(
      object.deliveryMode,
      specifiedType: const FullType(
        InstitutionModelThankYouMessageDtoDeliveryModeEnum,
      ),
    );
    yield r'claims_provider_confirmation';
    yield serializers.serialize(
      object.claimsProviderConfirmation,
      specifiedType: const FullType(bool),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        InstitutionModelThankYouMessageDtoStatusEnum,
      ),
    );
    yield r'refusal';
    yield object.refusal == null
        ? null
        : serializers.serialize(
            object.refusal,
            specifiedType: const FullType.nullable(String),
          );
    yield r'sandbox_receipt_ref';
    yield object.sandboxReceiptRef == null
        ? null
        : serializers.serialize(
            object.sandboxReceiptRef,
            specifiedType: const FullType.nullable(String),
          );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'intent_digest';
    yield serializers.serialize(
      object.intentDigest,
      specifiedType: const FullType(String),
    );
    yield r'created_by';
    yield serializers.serialize(
      object.createdBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'dispatched_at';
    yield object.dispatchedAt == null
        ? null
        : serializers.serialize(
            object.dispatchedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    InstitutionModelThankYouMessageDto object, {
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
    required InstitutionModelThankYouMessageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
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
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
          break;
        case r'queued_recipient_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.queuedRecipientId = valueDes;
          break;
        case r'purpose_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purposeId = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.channel = valueDes;
          break;
        case r'body_fields':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.bodyFields.replace(valueDes);
          break;
        case r'necessity_approved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.necessityApproved = valueDes;
          break;
        case r'delivery_mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelThankYouMessageDtoDeliveryModeEnum,
                    ),
                  )
                  as InstitutionModelThankYouMessageDtoDeliveryModeEnum;
          result.deliveryMode = valueDes;
          break;
        case r'claims_provider_confirmation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.claimsProviderConfirmation = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      InstitutionModelThankYouMessageDtoStatusEnum,
                    ),
                  )
                  as InstitutionModelThankYouMessageDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'refusal':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.refusal = valueDes;
          break;
        case r'sandbox_receipt_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.sandboxReceiptRef = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'intent_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentDigest = valueDes;
          break;
        case r'created_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.createdBy = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'dispatched_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.dispatchedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  InstitutionModelThankYouMessageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = InstitutionModelThankYouMessageDtoBuilder();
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

class InstitutionModelThankYouMessageDtoDeliveryModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'provider')
  static const InstitutionModelThankYouMessageDtoDeliveryModeEnum provider =
      _$institutionModelThankYouMessageDtoDeliveryModeEnum_provider;
  @BuiltValueEnumConst(wireName: r'manual_receipt')
  static const InstitutionModelThankYouMessageDtoDeliveryModeEnum
  manualReceipt =
      _$institutionModelThankYouMessageDtoDeliveryModeEnum_manualReceipt;

  static Serializer<InstitutionModelThankYouMessageDtoDeliveryModeEnum>
  get serializer =>
      _$institutionModelThankYouMessageDtoDeliveryModeEnumSerializer;

  const InstitutionModelThankYouMessageDtoDeliveryModeEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelThankYouMessageDtoDeliveryModeEnum>
  get values => _$institutionModelThankYouMessageDtoDeliveryModeEnumValues;
  static InstitutionModelThankYouMessageDtoDeliveryModeEnum valueOf(
    String name,
  ) => _$institutionModelThankYouMessageDtoDeliveryModeEnumValueOf(name);
}

class InstitutionModelThankYouMessageDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'queued')
  static const InstitutionModelThankYouMessageDtoStatusEnum queued =
      _$institutionModelThankYouMessageDtoStatusEnum_queued;
  @BuiltValueEnumConst(wireName: r'refused')
  static const InstitutionModelThankYouMessageDtoStatusEnum refused =
      _$institutionModelThankYouMessageDtoStatusEnum_refused;
  @BuiltValueEnumConst(wireName: r'sent_sandbox')
  static const InstitutionModelThankYouMessageDtoStatusEnum sentSandbox =
      _$institutionModelThankYouMessageDtoStatusEnum_sentSandbox;
  @BuiltValueEnumConst(wireName: r'recorded_manual')
  static const InstitutionModelThankYouMessageDtoStatusEnum recordedManual =
      _$institutionModelThankYouMessageDtoStatusEnum_recordedManual;

  static Serializer<InstitutionModelThankYouMessageDtoStatusEnum>
  get serializer => _$institutionModelThankYouMessageDtoStatusEnumSerializer;

  const InstitutionModelThankYouMessageDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<InstitutionModelThankYouMessageDtoStatusEnum> get values =>
      _$institutionModelThankYouMessageDtoStatusEnumValues;
  static InstitutionModelThankYouMessageDtoStatusEnum valueOf(String name) =>
      _$institutionModelThankYouMessageDtoStatusEnumValueOf(name);
}
