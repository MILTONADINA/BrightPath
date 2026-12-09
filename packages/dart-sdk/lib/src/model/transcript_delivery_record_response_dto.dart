//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_delivery_record_response_dto.g.dart';

/// TranscriptDeliveryRecordResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [requestId]
/// * [intentId]
/// * [purposeCode]
/// * [recipientId]
/// * [deliveredAt]
/// * [claim]
/// * [outcomeStatus]
/// * [outcomeEvidenceId]
/// * [outcomeObservedAt]
/// * [recordedBy]
/// * [recordedAt]
@BuiltValue()
abstract class TranscriptDeliveryRecordResponseDto
    implements
        Built<
          TranscriptDeliveryRecordResponseDto,
          TranscriptDeliveryRecordResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'request_id')
  String get requestId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'purpose_code')
  String get purposeCode;

  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  @BuiltValueField(wireName: r'delivered_at')
  DateTime get deliveredAt;

  @BuiltValueField(wireName: r'claim')
  TranscriptDeliveryRecordResponseDtoClaimEnum get claim;
  // enum claimEnum {  delivery_only,  };

  @BuiltValueField(wireName: r'outcome_status')
  TranscriptDeliveryRecordResponseDtoOutcomeStatusEnum get outcomeStatus;
  // enum outcomeStatusEnum {  not_evidenced,  evidenced,  };

  @BuiltValueField(wireName: r'outcome_evidence_id')
  String? get outcomeEvidenceId;

  @BuiltValueField(wireName: r'outcome_observed_at')
  DateTime? get outcomeObservedAt;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  TranscriptDeliveryRecordResponseDto._();

  factory TranscriptDeliveryRecordResponseDto([
    void updates(TranscriptDeliveryRecordResponseDtoBuilder b),
  ]) = _$TranscriptDeliveryRecordResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptDeliveryRecordResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptDeliveryRecordResponseDto> get serializer =>
      _$TranscriptDeliveryRecordResponseDtoSerializer();
}

class _$TranscriptDeliveryRecordResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptDeliveryRecordResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptDeliveryRecordResponseDto,
    _$TranscriptDeliveryRecordResponseDto,
  ];

  @override
  final String wireName = r'TranscriptDeliveryRecordResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptDeliveryRecordResponseDto object, {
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
    yield r'request_id';
    yield serializers.serialize(
      object.requestId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'purpose_code';
    yield serializers.serialize(
      object.purposeCode,
      specifiedType: const FullType(String),
    );
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
    yield r'delivered_at';
    yield serializers.serialize(
      object.deliveredAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'claim';
    yield serializers.serialize(
      object.claim,
      specifiedType: const FullType(
        TranscriptDeliveryRecordResponseDtoClaimEnum,
      ),
    );
    yield r'outcome_status';
    yield serializers.serialize(
      object.outcomeStatus,
      specifiedType: const FullType(
        TranscriptDeliveryRecordResponseDtoOutcomeStatusEnum,
      ),
    );
    yield r'outcome_evidence_id';
    yield object.outcomeEvidenceId == null
        ? null
        : serializers.serialize(
            object.outcomeEvidenceId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'outcome_observed_at';
    yield object.outcomeObservedAt == null
        ? null
        : serializers.serialize(
            object.outcomeObservedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'recorded_by';
    yield serializers.serialize(
      object.recordedBy,
      specifiedType: const FullType(String),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptDeliveryRecordResponseDto object, {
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
    required TranscriptDeliveryRecordResponseDtoBuilder result,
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
        case r'request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requestId = valueDes;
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
        case r'purpose_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purposeCode = valueDes;
          break;
        case r'recipient_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientId = valueDes;
          break;
        case r'delivered_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.deliveredAt = valueDes;
          break;
        case r'claim':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptDeliveryRecordResponseDtoClaimEnum,
                    ),
                  )
                  as TranscriptDeliveryRecordResponseDtoClaimEnum;
          result.claim = valueDes;
          break;
        case r'outcome_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptDeliveryRecordResponseDtoOutcomeStatusEnum,
                    ),
                  )
                  as TranscriptDeliveryRecordResponseDtoOutcomeStatusEnum;
          result.outcomeStatus = valueDes;
          break;
        case r'outcome_evidence_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.outcomeEvidenceId = valueDes;
          break;
        case r'outcome_observed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.outcomeObservedAt = valueDes;
          break;
        case r'recorded_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedBy = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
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
  TranscriptDeliveryRecordResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptDeliveryRecordResponseDtoBuilder();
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

class TranscriptDeliveryRecordResponseDtoClaimEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'delivery_only')
  static const TranscriptDeliveryRecordResponseDtoClaimEnum deliveryOnly =
      _$transcriptDeliveryRecordResponseDtoClaimEnum_deliveryOnly;

  static Serializer<TranscriptDeliveryRecordResponseDtoClaimEnum>
  get serializer => _$transcriptDeliveryRecordResponseDtoClaimEnumSerializer;

  const TranscriptDeliveryRecordResponseDtoClaimEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptDeliveryRecordResponseDtoClaimEnum> get values =>
      _$transcriptDeliveryRecordResponseDtoClaimEnumValues;
  static TranscriptDeliveryRecordResponseDtoClaimEnum valueOf(String name) =>
      _$transcriptDeliveryRecordResponseDtoClaimEnumValueOf(name);
}

class TranscriptDeliveryRecordResponseDtoOutcomeStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'not_evidenced')
  static const TranscriptDeliveryRecordResponseDtoOutcomeStatusEnum
  notEvidenced =
      _$transcriptDeliveryRecordResponseDtoOutcomeStatusEnum_notEvidenced;
  @BuiltValueEnumConst(wireName: r'evidenced')
  static const TranscriptDeliveryRecordResponseDtoOutcomeStatusEnum evidenced =
      _$transcriptDeliveryRecordResponseDtoOutcomeStatusEnum_evidenced;

  static Serializer<TranscriptDeliveryRecordResponseDtoOutcomeStatusEnum>
  get serializer =>
      _$transcriptDeliveryRecordResponseDtoOutcomeStatusEnumSerializer;

  const TranscriptDeliveryRecordResponseDtoOutcomeStatusEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptDeliveryRecordResponseDtoOutcomeStatusEnum>
  get values => _$transcriptDeliveryRecordResponseDtoOutcomeStatusEnumValues;
  static TranscriptDeliveryRecordResponseDtoOutcomeStatusEnum valueOf(
    String name,
  ) => _$transcriptDeliveryRecordResponseDtoOutcomeStatusEnumValueOf(name);
}
