//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_recognition_withheld_response_dto.g.dart';

/// TranscriptRecognitionWithheldResponseDto
///
/// Properties:
/// * [awardCode]
/// * [reason]
@BuiltValue()
abstract class TranscriptRecognitionWithheldResponseDto
    implements
        Built<
          TranscriptRecognitionWithheldResponseDto,
          TranscriptRecognitionWithheldResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'award_code')
  String get awardCode;

  @BuiltValueField(wireName: r'reason')
  TranscriptRecognitionWithheldResponseDtoReasonEnum get reason;
  // enum reasonEnum {  policy_not_configured,  no_approved_award,  consent_not_granted,  disclosure_not_authorized,  };

  TranscriptRecognitionWithheldResponseDto._();

  factory TranscriptRecognitionWithheldResponseDto([
    void updates(TranscriptRecognitionWithheldResponseDtoBuilder b),
  ]) = _$TranscriptRecognitionWithheldResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptRecognitionWithheldResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptRecognitionWithheldResponseDto> get serializer =>
      _$TranscriptRecognitionWithheldResponseDtoSerializer();
}

class _$TranscriptRecognitionWithheldResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptRecognitionWithheldResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptRecognitionWithheldResponseDto,
    _$TranscriptRecognitionWithheldResponseDto,
  ];

  @override
  final String wireName = r'TranscriptRecognitionWithheldResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptRecognitionWithheldResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'award_code';
    yield serializers.serialize(
      object.awardCode,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(
        TranscriptRecognitionWithheldResponseDtoReasonEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptRecognitionWithheldResponseDto object, {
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
    required TranscriptRecognitionWithheldResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'award_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardCode = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptRecognitionWithheldResponseDtoReasonEnum,
                    ),
                  )
                  as TranscriptRecognitionWithheldResponseDtoReasonEnum;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptRecognitionWithheldResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptRecognitionWithheldResponseDtoBuilder();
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

class TranscriptRecognitionWithheldResponseDtoReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'policy_not_configured')
  static const TranscriptRecognitionWithheldResponseDtoReasonEnum
  policyNotConfigured =
      _$transcriptRecognitionWithheldResponseDtoReasonEnum_policyNotConfigured;
  @BuiltValueEnumConst(wireName: r'no_approved_award')
  static const TranscriptRecognitionWithheldResponseDtoReasonEnum
  noApprovedAward =
      _$transcriptRecognitionWithheldResponseDtoReasonEnum_noApprovedAward;
  @BuiltValueEnumConst(wireName: r'consent_not_granted')
  static const TranscriptRecognitionWithheldResponseDtoReasonEnum
  consentNotGranted =
      _$transcriptRecognitionWithheldResponseDtoReasonEnum_consentNotGranted;
  @BuiltValueEnumConst(wireName: r'disclosure_not_authorized')
  static const TranscriptRecognitionWithheldResponseDtoReasonEnum
  disclosureNotAuthorized =
      _$transcriptRecognitionWithheldResponseDtoReasonEnum_disclosureNotAuthorized;

  static Serializer<TranscriptRecognitionWithheldResponseDtoReasonEnum>
  get serializer =>
      _$transcriptRecognitionWithheldResponseDtoReasonEnumSerializer;

  const TranscriptRecognitionWithheldResponseDtoReasonEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptRecognitionWithheldResponseDtoReasonEnum>
  get values => _$transcriptRecognitionWithheldResponseDtoReasonEnumValues;
  static TranscriptRecognitionWithheldResponseDtoReasonEnum valueOf(
    String name,
  ) => _$transcriptRecognitionWithheldResponseDtoReasonEnumValueOf(name);
}
