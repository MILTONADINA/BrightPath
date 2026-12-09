//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'preview_check_result_dto.g.dart';

/// PreviewCheckResultDto
///
/// Properties:
/// * [id]
/// * [intentId]
/// * [channel]
/// * [decision]
/// * [categories] - Sensitive-detail category names only; never the matched text.
/// * [checkedCategories] - Every category the minimisation gate evaluated.
/// * [previewChars] - Characters of text the preview surface shows
/// * [smsEncoding] - SMS only: encoding the body is sent in (3GPP TS 23.038). Null for email.
/// * [smsSegments] - SMS only: segments the body is sent as. Null for email. The approved segment budget is not yet configured, so this is measured, not judged.
/// * [smsUtf8Bytes] - SMS only: UTF-8 byte length of the body. Null for email.
/// * [replayed] - True when the intent had already been recorded
@BuiltValue()
abstract class PreviewCheckResultDto
    implements Built<PreviewCheckResultDto, PreviewCheckResultDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'channel')
  PreviewCheckResultDtoChannelEnum get channel;
  // enum channelEnum {  email,  sms,  };

  @BuiltValueField(wireName: r'decision')
  PreviewCheckResultDtoDecisionEnum get decision;
  // enum decisionEnum {  allowed,  refused,  };

  /// Sensitive-detail category names only; never the matched text.
  @BuiltValueField(wireName: r'categories')
  BuiltList<String> get categories;

  /// Every category the minimisation gate evaluated.
  @BuiltValueField(wireName: r'checked_categories')
  BuiltList<String> get checkedCategories;

  /// Characters of text the preview surface shows
  @BuiltValueField(wireName: r'preview_chars')
  num get previewChars;

  /// SMS only: encoding the body is sent in (3GPP TS 23.038). Null for email.
  @BuiltValueField(wireName: r'sms_encoding')
  PreviewCheckResultDtoSmsEncodingEnum? get smsEncoding;
  // enum smsEncodingEnum {  GSM-7,  UCS-2,  };

  /// SMS only: segments the body is sent as. Null for email. The approved segment budget is not yet configured, so this is measured, not judged.
  @BuiltValueField(wireName: r'sms_segments')
  JsonObject? get smsSegments;

  /// SMS only: UTF-8 byte length of the body. Null for email.
  @BuiltValueField(wireName: r'sms_utf8_bytes')
  JsonObject? get smsUtf8Bytes;

  /// True when the intent had already been recorded
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  PreviewCheckResultDto._();

  factory PreviewCheckResultDto([
    void updates(PreviewCheckResultDtoBuilder b),
  ]) = _$PreviewCheckResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PreviewCheckResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PreviewCheckResultDto> get serializer =>
      _$PreviewCheckResultDtoSerializer();
}

class _$PreviewCheckResultDtoSerializer
    implements PrimitiveSerializer<PreviewCheckResultDto> {
  @override
  final Iterable<Type> types = const [
    PreviewCheckResultDto,
    _$PreviewCheckResultDto,
  ];

  @override
  final String wireName = r'PreviewCheckResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PreviewCheckResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(PreviewCheckResultDtoChannelEnum),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(PreviewCheckResultDtoDecisionEnum),
    );
    yield r'categories';
    yield serializers.serialize(
      object.categories,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'checked_categories';
    yield serializers.serialize(
      object.checkedCategories,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'preview_chars';
    yield serializers.serialize(
      object.previewChars,
      specifiedType: const FullType(num),
    );
    yield r'sms_encoding';
    yield object.smsEncoding == null
        ? null
        : serializers.serialize(
            object.smsEncoding,
            specifiedType: const FullType.nullable(
              PreviewCheckResultDtoSmsEncodingEnum,
            ),
          );
    yield r'sms_segments';
    yield object.smsSegments == null
        ? null
        : serializers.serialize(
            object.smsSegments,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'sms_utf8_bytes';
    yield object.smsUtf8Bytes == null
        ? null
        : serializers.serialize(
            object.smsUtf8Bytes,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PreviewCheckResultDto object, {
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
    required PreviewCheckResultDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PreviewCheckResultDtoChannelEnum,
                    ),
                  )
                  as PreviewCheckResultDtoChannelEnum;
          result.channel = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PreviewCheckResultDtoDecisionEnum,
                    ),
                  )
                  as PreviewCheckResultDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'categories':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.categories.replace(valueDes);
          break;
        case r'checked_categories':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.checkedCategories.replace(valueDes);
          break;
        case r'preview_chars':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.previewChars = valueDes;
          break;
        case r'sms_encoding':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      PreviewCheckResultDtoSmsEncodingEnum,
                    ),
                  )
                  as PreviewCheckResultDtoSmsEncodingEnum?;
          if (valueDes == null) continue;
          result.smsEncoding = valueDes;
          break;
        case r'sms_segments':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.smsSegments = valueDes;
          break;
        case r'sms_utf8_bytes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.smsUtf8Bytes = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PreviewCheckResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PreviewCheckResultDtoBuilder();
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

class PreviewCheckResultDtoChannelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'email')
  static const PreviewCheckResultDtoChannelEnum email =
      _$previewCheckResultDtoChannelEnum_email;
  @BuiltValueEnumConst(wireName: r'sms')
  static const PreviewCheckResultDtoChannelEnum sms =
      _$previewCheckResultDtoChannelEnum_sms;

  static Serializer<PreviewCheckResultDtoChannelEnum> get serializer =>
      _$previewCheckResultDtoChannelEnumSerializer;

  const PreviewCheckResultDtoChannelEnum._(String name) : super(name);

  static BuiltSet<PreviewCheckResultDtoChannelEnum> get values =>
      _$previewCheckResultDtoChannelEnumValues;
  static PreviewCheckResultDtoChannelEnum valueOf(String name) =>
      _$previewCheckResultDtoChannelEnumValueOf(name);
}

class PreviewCheckResultDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'allowed')
  static const PreviewCheckResultDtoDecisionEnum allowed =
      _$previewCheckResultDtoDecisionEnum_allowed;
  @BuiltValueEnumConst(wireName: r'refused')
  static const PreviewCheckResultDtoDecisionEnum refused =
      _$previewCheckResultDtoDecisionEnum_refused;

  static Serializer<PreviewCheckResultDtoDecisionEnum> get serializer =>
      _$previewCheckResultDtoDecisionEnumSerializer;

  const PreviewCheckResultDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<PreviewCheckResultDtoDecisionEnum> get values =>
      _$previewCheckResultDtoDecisionEnumValues;
  static PreviewCheckResultDtoDecisionEnum valueOf(String name) =>
      _$previewCheckResultDtoDecisionEnumValueOf(name);
}

class PreviewCheckResultDtoSmsEncodingEnum extends EnumClass {
  /// SMS only: encoding the body is sent in (3GPP TS 23.038). Null for email.
  @BuiltValueEnumConst(wireName: r'GSM-7')
  static const PreviewCheckResultDtoSmsEncodingEnum gSM7 =
      _$previewCheckResultDtoSmsEncodingEnum_gSM7;

  /// SMS only: encoding the body is sent in (3GPP TS 23.038). Null for email.
  @BuiltValueEnumConst(wireName: r'UCS-2')
  static const PreviewCheckResultDtoSmsEncodingEnum uCS2 =
      _$previewCheckResultDtoSmsEncodingEnum_uCS2;

  static Serializer<PreviewCheckResultDtoSmsEncodingEnum> get serializer =>
      _$previewCheckResultDtoSmsEncodingEnumSerializer;

  const PreviewCheckResultDtoSmsEncodingEnum._(String name) : super(name);

  static BuiltSet<PreviewCheckResultDtoSmsEncodingEnum> get values =>
      _$previewCheckResultDtoSmsEncodingEnumValues;
  static PreviewCheckResultDtoSmsEncodingEnum valueOf(String name) =>
      _$previewCheckResultDtoSmsEncodingEnumValueOf(name);
}
