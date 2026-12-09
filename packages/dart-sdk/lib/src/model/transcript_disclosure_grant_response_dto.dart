//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_disclosure_grant_response_dto.g.dart';

/// TranscriptDisclosureGrantResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [intentId]
/// * [purposeCode]
/// * [recipientId]
/// * [status]
/// * [grantedBy]
/// * [recordedAt]
@BuiltValue()
abstract class TranscriptDisclosureGrantResponseDto
    implements
        Built<
          TranscriptDisclosureGrantResponseDto,
          TranscriptDisclosureGrantResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'purpose_code')
  String get purposeCode;

  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  @BuiltValueField(wireName: r'status')
  TranscriptDisclosureGrantResponseDtoStatusEnum get status;
  // enum statusEnum {  granted,  withdrawn,  };

  @BuiltValueField(wireName: r'granted_by')
  String get grantedBy;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  TranscriptDisclosureGrantResponseDto._();

  factory TranscriptDisclosureGrantResponseDto([
    void updates(TranscriptDisclosureGrantResponseDtoBuilder b),
  ]) = _$TranscriptDisclosureGrantResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptDisclosureGrantResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptDisclosureGrantResponseDto> get serializer =>
      _$TranscriptDisclosureGrantResponseDtoSerializer();
}

class _$TranscriptDisclosureGrantResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptDisclosureGrantResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptDisclosureGrantResponseDto,
    _$TranscriptDisclosureGrantResponseDto,
  ];

  @override
  final String wireName = r'TranscriptDisclosureGrantResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptDisclosureGrantResponseDto object, {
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
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        TranscriptDisclosureGrantResponseDtoStatusEnum,
      ),
    );
    yield r'granted_by';
    yield serializers.serialize(
      object.grantedBy,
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
    TranscriptDisclosureGrantResponseDto object, {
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
    required TranscriptDisclosureGrantResponseDtoBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptDisclosureGrantResponseDtoStatusEnum,
                    ),
                  )
                  as TranscriptDisclosureGrantResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'granted_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grantedBy = valueDes;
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
  TranscriptDisclosureGrantResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptDisclosureGrantResponseDtoBuilder();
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

class TranscriptDisclosureGrantResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'granted')
  static const TranscriptDisclosureGrantResponseDtoStatusEnum granted =
      _$transcriptDisclosureGrantResponseDtoStatusEnum_granted;
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const TranscriptDisclosureGrantResponseDtoStatusEnum withdrawn =
      _$transcriptDisclosureGrantResponseDtoStatusEnum_withdrawn;

  static Serializer<TranscriptDisclosureGrantResponseDtoStatusEnum>
  get serializer => _$transcriptDisclosureGrantResponseDtoStatusEnumSerializer;

  const TranscriptDisclosureGrantResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptDisclosureGrantResponseDtoStatusEnum> get values =>
      _$transcriptDisclosureGrantResponseDtoStatusEnumValues;
  static TranscriptDisclosureGrantResponseDtoStatusEnum valueOf(String name) =>
      _$transcriptDisclosureGrantResponseDtoStatusEnumValueOf(name);
}
