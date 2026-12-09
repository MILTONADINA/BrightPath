//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_request_selection_response_dto.g.dart';

/// TranscriptRequestSelectionResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [requestId]
/// * [intentId]
/// * [purposeCode]
/// * [recipientId]
/// * [transcriptType]
/// * [selectedBy]
/// * [selectedAt]
@BuiltValue()
abstract class TranscriptRequestSelectionResponseDto
    implements
        Built<
          TranscriptRequestSelectionResponseDto,
          TranscriptRequestSelectionResponseDtoBuilder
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

  @BuiltValueField(wireName: r'transcript_type')
  TranscriptRequestSelectionResponseDtoTranscriptTypeEnum get transcriptType;
  // enum transcriptTypeEnum {  official,  unofficial,  };

  @BuiltValueField(wireName: r'selected_by')
  String get selectedBy;

  @BuiltValueField(wireName: r'selected_at')
  DateTime get selectedAt;

  TranscriptRequestSelectionResponseDto._();

  factory TranscriptRequestSelectionResponseDto([
    void updates(TranscriptRequestSelectionResponseDtoBuilder b),
  ]) = _$TranscriptRequestSelectionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptRequestSelectionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptRequestSelectionResponseDto> get serializer =>
      _$TranscriptRequestSelectionResponseDtoSerializer();
}

class _$TranscriptRequestSelectionResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptRequestSelectionResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptRequestSelectionResponseDto,
    _$TranscriptRequestSelectionResponseDto,
  ];

  @override
  final String wireName = r'TranscriptRequestSelectionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptRequestSelectionResponseDto object, {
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
    yield r'transcript_type';
    yield serializers.serialize(
      object.transcriptType,
      specifiedType: const FullType(
        TranscriptRequestSelectionResponseDtoTranscriptTypeEnum,
      ),
    );
    yield r'selected_by';
    yield serializers.serialize(
      object.selectedBy,
      specifiedType: const FullType(String),
    );
    yield r'selected_at';
    yield serializers.serialize(
      object.selectedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptRequestSelectionResponseDto object, {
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
    required TranscriptRequestSelectionResponseDtoBuilder result,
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
        case r'transcript_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptRequestSelectionResponseDtoTranscriptTypeEnum,
                    ),
                  )
                  as TranscriptRequestSelectionResponseDtoTranscriptTypeEnum;
          result.transcriptType = valueDes;
          break;
        case r'selected_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.selectedBy = valueDes;
          break;
        case r'selected_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.selectedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptRequestSelectionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptRequestSelectionResponseDtoBuilder();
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

class TranscriptRequestSelectionResponseDtoTranscriptTypeEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'official')
  static const TranscriptRequestSelectionResponseDtoTranscriptTypeEnum
  official = _$transcriptRequestSelectionResponseDtoTranscriptTypeEnum_official;
  @BuiltValueEnumConst(wireName: r'unofficial')
  static const TranscriptRequestSelectionResponseDtoTranscriptTypeEnum
  unofficial =
      _$transcriptRequestSelectionResponseDtoTranscriptTypeEnum_unofficial;

  static Serializer<TranscriptRequestSelectionResponseDtoTranscriptTypeEnum>
  get serializer =>
      _$transcriptRequestSelectionResponseDtoTranscriptTypeEnumSerializer;

  const TranscriptRequestSelectionResponseDtoTranscriptTypeEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptRequestSelectionResponseDtoTranscriptTypeEnum>
  get values => _$transcriptRequestSelectionResponseDtoTranscriptTypeEnumValues;
  static TranscriptRequestSelectionResponseDtoTranscriptTypeEnum valueOf(
    String name,
  ) => _$transcriptRequestSelectionResponseDtoTranscriptTypeEnumValueOf(name);
}
