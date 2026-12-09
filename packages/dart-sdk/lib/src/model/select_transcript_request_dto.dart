//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'select_transcript_request_dto.g.dart';

/// SelectTranscriptRequestDto
///
/// Properties:
/// * [intentId] - Client idempotency key
/// * [purposeCode]
/// * [recipientId]
/// * [transcriptType]
@BuiltValue()
abstract class SelectTranscriptRequestDto
    implements
        Built<SelectTranscriptRequestDto, SelectTranscriptRequestDtoBuilder> {
  /// Client idempotency key
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'purpose_code')
  String get purposeCode;

  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  @BuiltValueField(wireName: r'transcript_type')
  SelectTranscriptRequestDtoTranscriptTypeEnum get transcriptType;
  // enum transcriptTypeEnum {  official,  unofficial,  };

  SelectTranscriptRequestDto._();

  factory SelectTranscriptRequestDto([
    void updates(SelectTranscriptRequestDtoBuilder b),
  ]) = _$SelectTranscriptRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SelectTranscriptRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SelectTranscriptRequestDto> get serializer =>
      _$SelectTranscriptRequestDtoSerializer();
}

class _$SelectTranscriptRequestDtoSerializer
    implements PrimitiveSerializer<SelectTranscriptRequestDto> {
  @override
  final Iterable<Type> types = const [
    SelectTranscriptRequestDto,
    _$SelectTranscriptRequestDto,
  ];

  @override
  final String wireName = r'SelectTranscriptRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SelectTranscriptRequestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
        SelectTranscriptRequestDtoTranscriptTypeEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SelectTranscriptRequestDto object, {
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
    required SelectTranscriptRequestDtoBuilder result,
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
                      SelectTranscriptRequestDtoTranscriptTypeEnum,
                    ),
                  )
                  as SelectTranscriptRequestDtoTranscriptTypeEnum;
          result.transcriptType = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SelectTranscriptRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SelectTranscriptRequestDtoBuilder();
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

class SelectTranscriptRequestDtoTranscriptTypeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'official')
  static const SelectTranscriptRequestDtoTranscriptTypeEnum official =
      _$selectTranscriptRequestDtoTranscriptTypeEnum_official;
  @BuiltValueEnumConst(wireName: r'unofficial')
  static const SelectTranscriptRequestDtoTranscriptTypeEnum unofficial =
      _$selectTranscriptRequestDtoTranscriptTypeEnum_unofficial;

  static Serializer<SelectTranscriptRequestDtoTranscriptTypeEnum>
  get serializer => _$selectTranscriptRequestDtoTranscriptTypeEnumSerializer;

  const SelectTranscriptRequestDtoTranscriptTypeEnum._(String name)
    : super(name);

  static BuiltSet<SelectTranscriptRequestDtoTranscriptTypeEnum> get values =>
      _$selectTranscriptRequestDtoTranscriptTypeEnumValues;
  static SelectTranscriptRequestDtoTranscriptTypeEnum valueOf(String name) =>
      _$selectTranscriptRequestDtoTranscriptTypeEnumValueOf(name);
}
