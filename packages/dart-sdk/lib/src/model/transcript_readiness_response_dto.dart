//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transcript_readiness_response_dto.g.dart';

/// TranscriptReadinessResponseDto
///
/// Properties:
/// * [status]
/// * [operation] - Present only when not_configured
/// * [missing] - Present only when not_configured
@BuiltValue()
abstract class TranscriptReadinessResponseDto
    implements
        Built<
          TranscriptReadinessResponseDto,
          TranscriptReadinessResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'status')
  TranscriptReadinessResponseDtoStatusEnum get status;
  // enum statusEnum {  ready,  not_configured,  };

  /// Present only when not_configured
  @BuiltValueField(wireName: r'operation')
  TranscriptReadinessResponseDtoOperationEnum? get operation;
  // enum operationEnum {  grade_mapping,  gpa,  official_transcript,  fee,  };

  /// Present only when not_configured
  @BuiltValueField(wireName: r'missing')
  BuiltList<TranscriptReadinessResponseDtoMissingEnum>? get missing;
  // enum missingEnum {  grading_scale,  gpa_rule,  issuer_schema,  fee_schedule,  disclosure_policy,  };

  TranscriptReadinessResponseDto._();

  factory TranscriptReadinessResponseDto([
    void updates(TranscriptReadinessResponseDtoBuilder b),
  ]) = _$TranscriptReadinessResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TranscriptReadinessResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TranscriptReadinessResponseDto> get serializer =>
      _$TranscriptReadinessResponseDtoSerializer();
}

class _$TranscriptReadinessResponseDtoSerializer
    implements PrimitiveSerializer<TranscriptReadinessResponseDto> {
  @override
  final Iterable<Type> types = const [
    TranscriptReadinessResponseDto,
    _$TranscriptReadinessResponseDto,
  ];

  @override
  final String wireName = r'TranscriptReadinessResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TranscriptReadinessResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(TranscriptReadinessResponseDtoStatusEnum),
    );
    if (object.operation != null) {
      yield r'operation';
      yield serializers.serialize(
        object.operation,
        specifiedType: const FullType(
          TranscriptReadinessResponseDtoOperationEnum,
        ),
      );
    }
    if (object.missing != null) {
      yield r'missing';
      yield serializers.serialize(
        object.missing,
        specifiedType: const FullType(BuiltList, [
          FullType(TranscriptReadinessResponseDtoMissingEnum),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TranscriptReadinessResponseDto object, {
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
    required TranscriptReadinessResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptReadinessResponseDtoStatusEnum,
                    ),
                  )
                  as TranscriptReadinessResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TranscriptReadinessResponseDtoOperationEnum,
                    ),
                  )
                  as TranscriptReadinessResponseDtoOperationEnum;
          result.operation = valueDes;
          break;
        case r'missing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(TranscriptReadinessResponseDtoMissingEnum),
                    ]),
                  )
                  as BuiltList<TranscriptReadinessResponseDtoMissingEnum>;
          result.missing.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TranscriptReadinessResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TranscriptReadinessResponseDtoBuilder();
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

class TranscriptReadinessResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ready')
  static const TranscriptReadinessResponseDtoStatusEnum ready =
      _$transcriptReadinessResponseDtoStatusEnum_ready;
  @BuiltValueEnumConst(wireName: r'not_configured')
  static const TranscriptReadinessResponseDtoStatusEnum notConfigured =
      _$transcriptReadinessResponseDtoStatusEnum_notConfigured;

  static Serializer<TranscriptReadinessResponseDtoStatusEnum> get serializer =>
      _$transcriptReadinessResponseDtoStatusEnumSerializer;

  const TranscriptReadinessResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<TranscriptReadinessResponseDtoStatusEnum> get values =>
      _$transcriptReadinessResponseDtoStatusEnumValues;
  static TranscriptReadinessResponseDtoStatusEnum valueOf(String name) =>
      _$transcriptReadinessResponseDtoStatusEnumValueOf(name);
}

class TranscriptReadinessResponseDtoOperationEnum extends EnumClass {
  /// Present only when not_configured
  @BuiltValueEnumConst(wireName: r'grade_mapping')
  static const TranscriptReadinessResponseDtoOperationEnum gradeMapping =
      _$transcriptReadinessResponseDtoOperationEnum_gradeMapping;

  /// Present only when not_configured
  @BuiltValueEnumConst(wireName: r'gpa')
  static const TranscriptReadinessResponseDtoOperationEnum gpa =
      _$transcriptReadinessResponseDtoOperationEnum_gpa;

  /// Present only when not_configured
  @BuiltValueEnumConst(wireName: r'official_transcript')
  static const TranscriptReadinessResponseDtoOperationEnum officialTranscript =
      _$transcriptReadinessResponseDtoOperationEnum_officialTranscript;

  /// Present only when not_configured
  @BuiltValueEnumConst(wireName: r'fee')
  static const TranscriptReadinessResponseDtoOperationEnum fee =
      _$transcriptReadinessResponseDtoOperationEnum_fee;

  static Serializer<TranscriptReadinessResponseDtoOperationEnum>
  get serializer => _$transcriptReadinessResponseDtoOperationEnumSerializer;

  const TranscriptReadinessResponseDtoOperationEnum._(String name)
    : super(name);

  static BuiltSet<TranscriptReadinessResponseDtoOperationEnum> get values =>
      _$transcriptReadinessResponseDtoOperationEnumValues;
  static TranscriptReadinessResponseDtoOperationEnum valueOf(String name) =>
      _$transcriptReadinessResponseDtoOperationEnumValueOf(name);
}

class TranscriptReadinessResponseDtoMissingEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'grading_scale')
  static const TranscriptReadinessResponseDtoMissingEnum gradingScale =
      _$transcriptReadinessResponseDtoMissingEnum_gradingScale;
  @BuiltValueEnumConst(wireName: r'gpa_rule')
  static const TranscriptReadinessResponseDtoMissingEnum gpaRule =
      _$transcriptReadinessResponseDtoMissingEnum_gpaRule;
  @BuiltValueEnumConst(wireName: r'issuer_schema')
  static const TranscriptReadinessResponseDtoMissingEnum issuerSchema =
      _$transcriptReadinessResponseDtoMissingEnum_issuerSchema;
  @BuiltValueEnumConst(wireName: r'fee_schedule')
  static const TranscriptReadinessResponseDtoMissingEnum feeSchedule =
      _$transcriptReadinessResponseDtoMissingEnum_feeSchedule;
  @BuiltValueEnumConst(wireName: r'disclosure_policy')
  static const TranscriptReadinessResponseDtoMissingEnum disclosurePolicy =
      _$transcriptReadinessResponseDtoMissingEnum_disclosurePolicy;

  static Serializer<TranscriptReadinessResponseDtoMissingEnum> get serializer =>
      _$transcriptReadinessResponseDtoMissingEnumSerializer;

  const TranscriptReadinessResponseDtoMissingEnum._(String name) : super(name);

  static BuiltSet<TranscriptReadinessResponseDtoMissingEnum> get values =>
      _$transcriptReadinessResponseDtoMissingEnumValues;
  static TranscriptReadinessResponseDtoMissingEnum valueOf(String name) =>
      _$transcriptReadinessResponseDtoMissingEnumValueOf(name);
}
