//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'enrolment_exit_correction_dto.g.dart';

/// EnrolmentExitCorrectionDto
///
/// Properties:
/// * [effectiveAt] - Corrected effective instant, ISO 8601 with an explicit offset (not in the future)
/// * [reasonCode] - Corrected reason code; a correction can never turn a voluntary withdrawal into an involuntary exclusion
/// * [reasonText] - Corrected optional minimal reason; never required
/// * [intentId] - Client intent id; a replay returns the same result
@BuiltValue()
abstract class EnrolmentExitCorrectionDto
    implements
        Built<EnrolmentExitCorrectionDto, EnrolmentExitCorrectionDtoBuilder> {
  /// Corrected effective instant, ISO 8601 with an explicit offset (not in the future)
  @BuiltValueField(wireName: r'effective_at')
  String? get effectiveAt;

  /// Corrected reason code; a correction can never turn a voluntary withdrawal into an involuntary exclusion
  @BuiltValueField(wireName: r'reason_code')
  EnrolmentExitCorrectionDtoReasonCodeEnum? get reasonCode;
  // enum reasonCodeEnum {  VOLUNTARY,  };

  /// Corrected optional minimal reason; never required
  @BuiltValueField(wireName: r'reason_text')
  String? get reasonText;

  /// Client intent id; a replay returns the same result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  EnrolmentExitCorrectionDto._();

  factory EnrolmentExitCorrectionDto([
    void updates(EnrolmentExitCorrectionDtoBuilder b),
  ]) = _$EnrolmentExitCorrectionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EnrolmentExitCorrectionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EnrolmentExitCorrectionDto> get serializer =>
      _$EnrolmentExitCorrectionDtoSerializer();
}

class _$EnrolmentExitCorrectionDtoSerializer
    implements PrimitiveSerializer<EnrolmentExitCorrectionDto> {
  @override
  final Iterable<Type> types = const [
    EnrolmentExitCorrectionDto,
    _$EnrolmentExitCorrectionDto,
  ];

  @override
  final String wireName = r'EnrolmentExitCorrectionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EnrolmentExitCorrectionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.effectiveAt != null) {
      yield r'effective_at';
      yield serializers.serialize(
        object.effectiveAt,
        specifiedType: const FullType(String),
      );
    }
    if (object.reasonCode != null) {
      yield r'reason_code';
      yield serializers.serialize(
        object.reasonCode,
        specifiedType: const FullType(EnrolmentExitCorrectionDtoReasonCodeEnum),
      );
    }
    if (object.reasonText != null) {
      yield r'reason_text';
      yield serializers.serialize(
        object.reasonText,
        specifiedType: const FullType(String),
      );
    }
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    EnrolmentExitCorrectionDto object, {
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
    required EnrolmentExitCorrectionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveAt = valueDes;
          break;
        case r'reason_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      EnrolmentExitCorrectionDtoReasonCodeEnum,
                    ),
                  )
                  as EnrolmentExitCorrectionDtoReasonCodeEnum;
          result.reasonCode = valueDes;
          break;
        case r'reason_text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reasonText = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EnrolmentExitCorrectionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EnrolmentExitCorrectionDtoBuilder();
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

class EnrolmentExitCorrectionDtoReasonCodeEnum extends EnumClass {
  /// Corrected reason code; a correction can never turn a voluntary withdrawal into an involuntary exclusion
  @BuiltValueEnumConst(wireName: r'VOLUNTARY')
  static const EnrolmentExitCorrectionDtoReasonCodeEnum VOLUNTARY =
      _$enrolmentExitCorrectionDtoReasonCodeEnum_VOLUNTARY;

  static Serializer<EnrolmentExitCorrectionDtoReasonCodeEnum> get serializer =>
      _$enrolmentExitCorrectionDtoReasonCodeEnumSerializer;

  const EnrolmentExitCorrectionDtoReasonCodeEnum._(String name) : super(name);

  static BuiltSet<EnrolmentExitCorrectionDtoReasonCodeEnum> get values =>
      _$enrolmentExitCorrectionDtoReasonCodeEnumValues;
  static EnrolmentExitCorrectionDtoReasonCodeEnum valueOf(String name) =>
      _$enrolmentExitCorrectionDtoReasonCodeEnumValueOf(name);
}
