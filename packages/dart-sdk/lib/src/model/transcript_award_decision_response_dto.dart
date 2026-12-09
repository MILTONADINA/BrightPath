//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_award_decision_response_dto.g.dart';

/// TranscriptAwardDecisionResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [awardCode]
/// * [status]
/// * [consent]
/// * [intentId]
/// * [recordedSeq] - Postgres bigint sequence as a decimal string
/// * [recordedBy]
/// * [recordedAt]
/// * [correctsDecisionId]
@BuiltValue()
abstract class TranscriptAwardDecisionResponseDto
    implements
        Built<
          TranscriptAwardDecisionResponseDto,
          TranscriptAwardDecisionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'award_code')
  String get awardCode;

  @BuiltValueField(wireName: r'status')
  TranscriptAwardDecisionResponseDtoStatusEnum get status;
  // enum statusEnum {  approved,  pending,  withdrawn,  };

  @BuiltValueField(wireName: r'consent')
  TranscriptAwardDecisionResponseDtoConsentEnum get consent;
  // enum consentEnum {  granted,  not_recorded,  withdrawn,  };

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Postgres bigint sequence as a decimal string
  @BuiltValueField(wireName: r'recorded_seq')
  String get recordedSeq;

  @BuiltValueField(wireName: r'recorded_by')
  String get recordedBy;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  @BuiltValueField(wireName: r'corrects_decision_id')
  String? get correctsDecisionId;

  TranscriptAwardDecisionResponseDto._();

  factory TranscriptAwardDecisionResponseDto([
    void updates(TranscriptAwardDecisionResponseDtoBuilder b),
  ]) = _$TranscriptAwardDecisionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptAwardDecisionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptAwardDecisionResponseDto> get serializer =>
      _$TranscriptAwardDecisionResponseDtoSerializer();
}

class _$TranscriptAwardDecisionResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptAwardDecisionResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptAwardDecisionResponseDto,
    _$TranscriptAwardDecisionResponseDto,
  ];

  @override
  final String wireName = r'TranscriptAwardDecisionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptAwardDecisionResponseDto object, {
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
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'award_code';
    yield serializers.serialize(
      object.awardCode,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        TranscriptAwardDecisionResponseDtoStatusEnum,
      ),
    );
    yield r'consent';
    yield serializers.serialize(
      object.consent,
      specifiedType: const FullType(
        TranscriptAwardDecisionResponseDtoConsentEnum,
      ),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'recorded_seq';
    yield serializers.serialize(
      object.recordedSeq,
      specifiedType: const FullType(String),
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
    yield r'corrects_decision_id';
    yield object.correctsDecisionId == null
        ? null
        : serializers.serialize(
            object.correctsDecisionId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptAwardDecisionResponseDto object, {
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
    required TranscriptAwardDecisionResponseDtoBuilder result,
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'award_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardCode = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptAwardDecisionResponseDtoStatusEnum,
                    ),
                  )
                  as TranscriptAwardDecisionResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'consent':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptAwardDecisionResponseDtoConsentEnum,
                    ),
                  )
                  as TranscriptAwardDecisionResponseDtoConsentEnum;
          result.consent = valueDes;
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
        case r'recorded_seq':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recordedSeq = valueDes;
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
        case r'corrects_decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctsDecisionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptAwardDecisionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptAwardDecisionResponseDtoBuilder();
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

class TranscriptAwardDecisionResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'approved')
  static const TranscriptAwardDecisionResponseDtoStatusEnum approved =
      _$transcriptAwardDecisionResponseDtoStatusEnum_approved;
  @BuiltValueEnumConst(wireName: r'pending')
  static const TranscriptAwardDecisionResponseDtoStatusEnum pending =
      _$transcriptAwardDecisionResponseDtoStatusEnum_pending;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const TranscriptAwardDecisionResponseDtoStatusEnum withdrawn =
      _$transcriptAwardDecisionResponseDtoStatusEnum_withdrawn;

  static Serializer<TranscriptAwardDecisionResponseDtoStatusEnum>
  get serializer => _$transcriptAwardDecisionResponseDtoStatusEnumSerializer;

  const TranscriptAwardDecisionResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptAwardDecisionResponseDtoStatusEnum> get values =>
      _$transcriptAwardDecisionResponseDtoStatusEnumValues;
  static TranscriptAwardDecisionResponseDtoStatusEnum valueOf(String name) =>
      _$transcriptAwardDecisionResponseDtoStatusEnumValueOf(name);
}

class TranscriptAwardDecisionResponseDtoConsentEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'granted')
  static const TranscriptAwardDecisionResponseDtoConsentEnum granted =
      _$transcriptAwardDecisionResponseDtoConsentEnum_granted;
  @BuiltValueEnumConst(wireName: r'not_recorded')
  static const TranscriptAwardDecisionResponseDtoConsentEnum notRecorded =
      _$transcriptAwardDecisionResponseDtoConsentEnum_notRecorded;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const TranscriptAwardDecisionResponseDtoConsentEnum withdrawn =
      _$transcriptAwardDecisionResponseDtoConsentEnum_withdrawn;

  static Serializer<TranscriptAwardDecisionResponseDtoConsentEnum>
  get serializer => _$transcriptAwardDecisionResponseDtoConsentEnumSerializer;

  const TranscriptAwardDecisionResponseDtoConsentEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptAwardDecisionResponseDtoConsentEnum> get values =>
      _$transcriptAwardDecisionResponseDtoConsentEnumValues;
  static TranscriptAwardDecisionResponseDtoConsentEnum valueOf(String name) =>
      _$transcriptAwardDecisionResponseDtoConsentEnumValueOf(name);
}
