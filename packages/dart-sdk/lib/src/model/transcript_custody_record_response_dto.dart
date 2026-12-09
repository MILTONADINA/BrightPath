//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_custody_record_response_dto.g.dart';

/// TranscriptCustodyRecordResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [issuanceId]
/// * [intentId]
/// * [custodyKind]
/// * [recipientRef]
/// * [receiptAt]
/// * [recordedBy]
/// * [recordedAt]
@BuiltValue()
abstract class TranscriptCustodyRecordResponseDto
    implements
        Built<
          TranscriptCustodyRecordResponseDto,
          TranscriptCustodyRecordResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'issuance_id')
  String get issuanceId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'custody_kind')
  TranscriptCustodyRecordResponseDtoCustodyKindEnum get custodyKind;
  // enum custodyKindEnum {  physical_issue,  };

  @BuiltValueField(wireName: r'recipient_ref')
  String get recipientRef;

  @BuiltValueField(wireName: r'receipt_at')
  DateTime get receiptAt;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  TranscriptCustodyRecordResponseDto._();

  factory TranscriptCustodyRecordResponseDto([
    void updates(TranscriptCustodyRecordResponseDtoBuilder b),
  ]) = _$TranscriptCustodyRecordResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptCustodyRecordResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptCustodyRecordResponseDto> get serializer =>
      _$TranscriptCustodyRecordResponseDtoSerializer();
}

class _$TranscriptCustodyRecordResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptCustodyRecordResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptCustodyRecordResponseDto,
    _$TranscriptCustodyRecordResponseDto,
  ];

  @override
  final String wireName = r'TranscriptCustodyRecordResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptCustodyRecordResponseDto object, {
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
    yield r'issuance_id';
    yield serializers.serialize(
      object.issuanceId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'custody_kind';
    yield serializers.serialize(
      object.custodyKind,
      specifiedType: const FullType(
        TranscriptCustodyRecordResponseDtoCustodyKindEnum,
      ),
    );
    yield r'recipient_ref';
    yield serializers.serialize(
      object.recipientRef,
      specifiedType: const FullType(String),
    );
    yield r'receipt_at';
    yield serializers.serialize(
      object.receiptAt,
      specifiedType: const FullType(DateTime),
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
    TranscriptCustodyRecordResponseDto object, {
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
    required TranscriptCustodyRecordResponseDtoBuilder result,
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
        case r'issuance_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuanceId = valueDes;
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
        case r'custody_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptCustodyRecordResponseDtoCustodyKindEnum,
                    ),
                  )
                  as TranscriptCustodyRecordResponseDtoCustodyKindEnum;
          result.custodyKind = valueDes;
          break;
        case r'recipient_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientRef = valueDes;
          break;
        case r'receipt_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.receiptAt = valueDes;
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
  TranscriptCustodyRecordResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptCustodyRecordResponseDtoBuilder();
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

class TranscriptCustodyRecordResponseDtoCustodyKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'physical_issue')
  static const TranscriptCustodyRecordResponseDtoCustodyKindEnum physicalIssue =
      _$transcriptCustodyRecordResponseDtoCustodyKindEnum_physicalIssue;

  static Serializer<TranscriptCustodyRecordResponseDtoCustodyKindEnum>
  get serializer =>
      _$transcriptCustodyRecordResponseDtoCustodyKindEnumSerializer;

  const TranscriptCustodyRecordResponseDtoCustodyKindEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptCustodyRecordResponseDtoCustodyKindEnum>
  get values => _$transcriptCustodyRecordResponseDtoCustodyKindEnumValues;
  static TranscriptCustodyRecordResponseDtoCustodyKindEnum valueOf(
    String name,
  ) => _$transcriptCustodyRecordResponseDtoCustodyKindEnumValueOf(name);
}
