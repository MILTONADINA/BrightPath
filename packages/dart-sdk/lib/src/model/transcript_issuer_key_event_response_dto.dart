//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_issuer_key_event_response_dto.g.dart';

/// TranscriptIssuerKeyEventResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [issuerId]
/// * [keyVersion]
/// * [eventKind]
/// * [supersededByVersion]
/// * [reason]
/// * [intentId]
/// * [actorId]
/// * [createdAt]
@BuiltValue()
abstract class TranscriptIssuerKeyEventResponseDto
    implements
        Built<
          TranscriptIssuerKeyEventResponseDto,
          TranscriptIssuerKeyEventResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'issuer_id')
  String get issuerId;

  @BuiltValueField(wireName: r'key_version')
  num get keyVersion;

  @BuiltValueField(wireName: r'event_kind')
  TranscriptIssuerKeyEventResponseDtoEventKindEnum get eventKind;
  // enum eventKindEnum {  revoked,  superseded,  };

  @BuiltValueField(wireName: r'superseded_by_version')
  num? get supersededByVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'actor_id')
  String get actorId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  TranscriptIssuerKeyEventResponseDto._();

  factory TranscriptIssuerKeyEventResponseDto([
    void updates(TranscriptIssuerKeyEventResponseDtoBuilder b),
  ]) = _$TranscriptIssuerKeyEventResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptIssuerKeyEventResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptIssuerKeyEventResponseDto> get serializer =>
      _$TranscriptIssuerKeyEventResponseDtoSerializer();
}

class _$TranscriptIssuerKeyEventResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptIssuerKeyEventResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptIssuerKeyEventResponseDto,
    _$TranscriptIssuerKeyEventResponseDto,
  ];

  @override
  final String wireName = r'TranscriptIssuerKeyEventResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptIssuerKeyEventResponseDto object, {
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
    yield r'issuer_id';
    yield serializers.serialize(
      object.issuerId,
      specifiedType: const FullType(String),
    );
    yield r'key_version';
    yield serializers.serialize(
      object.keyVersion,
      specifiedType: const FullType(num),
    );
    yield r'event_kind';
    yield serializers.serialize(
      object.eventKind,
      specifiedType: const FullType(
        TranscriptIssuerKeyEventResponseDtoEventKindEnum,
      ),
    );
    yield r'superseded_by_version';
    yield object.supersededByVersion == null
        ? null
        : serializers.serialize(
            object.supersededByVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'actor_id';
    yield serializers.serialize(
      object.actorId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptIssuerKeyEventResponseDto object, {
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
    required TranscriptIssuerKeyEventResponseDtoBuilder result,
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
        case r'issuer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuerId = valueDes;
          break;
        case r'key_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.keyVersion = valueDes;
          break;
        case r'event_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptIssuerKeyEventResponseDtoEventKindEnum,
                    ),
                  )
                  as TranscriptIssuerKeyEventResponseDtoEventKindEnum;
          result.eventKind = valueDes;
          break;
        case r'superseded_by_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.supersededByVersion = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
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
        case r'actor_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actorId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptIssuerKeyEventResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptIssuerKeyEventResponseDtoBuilder();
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

class TranscriptIssuerKeyEventResponseDtoEventKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'revoked')
  static const TranscriptIssuerKeyEventResponseDtoEventKindEnum revoked =
      _$transcriptIssuerKeyEventResponseDtoEventKindEnum_revoked;
  @BuiltValueEnumConst(wireName: r'superseded')
  static const TranscriptIssuerKeyEventResponseDtoEventKindEnum superseded =
      _$transcriptIssuerKeyEventResponseDtoEventKindEnum_superseded;

  static Serializer<TranscriptIssuerKeyEventResponseDtoEventKindEnum>
  get serializer =>
      _$transcriptIssuerKeyEventResponseDtoEventKindEnumSerializer;

  const TranscriptIssuerKeyEventResponseDtoEventKindEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptIssuerKeyEventResponseDtoEventKindEnum>
  get values => _$transcriptIssuerKeyEventResponseDtoEventKindEnumValues;
  static TranscriptIssuerKeyEventResponseDtoEventKindEnum valueOf(
    String name,
  ) => _$transcriptIssuerKeyEventResponseDtoEventKindEnumValueOf(name);
}
