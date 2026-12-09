//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'withdraw_enrollment_dto.g.dart';

/// WithdrawEnrollmentDto
///
/// Properties:
/// * [effectiveAt] - Effective instant of the withdrawal, ISO 8601 with an explicit offset (not in the future)
/// * [reasonCode] - Withdrawal reason code; involuntary exclusion is not a withdrawal and stays disabled
/// * [reasonText] - Optional minimal reason; never required
/// * [intentId] - Client intent id; a replay returns the same result
@BuiltValue()
abstract class WithdrawEnrollmentDto
    implements Built<WithdrawEnrollmentDto, WithdrawEnrollmentDtoBuilder> {
  /// Effective instant of the withdrawal, ISO 8601 with an explicit offset (not in the future)
  @BuiltValueField(wireName: r'effective_at')
  String get effectiveAt;

  /// Withdrawal reason code; involuntary exclusion is not a withdrawal and stays disabled
  @BuiltValueField(wireName: r'reason_code')
  WithdrawEnrollmentDtoReasonCodeEnum get reasonCode;
  // enum reasonCodeEnum {  VOLUNTARY,  };

  /// Optional minimal reason; never required
  @BuiltValueField(wireName: r'reason_text')
  String? get reasonText;

  /// Client intent id; a replay returns the same result
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  WithdrawEnrollmentDto._();

  factory WithdrawEnrollmentDto([
    void updates(WithdrawEnrollmentDtoBuilder b),
  ]) = _$WithdrawEnrollmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WithdrawEnrollmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WithdrawEnrollmentDto> get serializer =>
      _$WithdrawEnrollmentDtoSerializer();
}

class _$WithdrawEnrollmentDtoSerializer
    implements PrimitiveSerializer<WithdrawEnrollmentDto> {
  @override
  final Iterable<Type> types = const [
    WithdrawEnrollmentDto,
    _$WithdrawEnrollmentDto,
  ];

  @override
  final String wireName = r'WithdrawEnrollmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WithdrawEnrollmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(String),
    );
    yield r'reason_code';
    yield serializers.serialize(
      object.reasonCode,
      specifiedType: const FullType(WithdrawEnrollmentDtoReasonCodeEnum),
    );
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
    WithdrawEnrollmentDto object, {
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
    required WithdrawEnrollmentDtoBuilder result,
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
                      WithdrawEnrollmentDtoReasonCodeEnum,
                    ),
                  )
                  as WithdrawEnrollmentDtoReasonCodeEnum;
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
  WithdrawEnrollmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WithdrawEnrollmentDtoBuilder();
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

class WithdrawEnrollmentDtoReasonCodeEnum extends EnumClass {
  /// Withdrawal reason code; involuntary exclusion is not a withdrawal and stays disabled
  @BuiltValueEnumConst(wireName: r'VOLUNTARY')
  static const WithdrawEnrollmentDtoReasonCodeEnum VOLUNTARY =
      _$withdrawEnrollmentDtoReasonCodeEnum_VOLUNTARY;

  static Serializer<WithdrawEnrollmentDtoReasonCodeEnum> get serializer =>
      _$withdrawEnrollmentDtoReasonCodeEnumSerializer;

  const WithdrawEnrollmentDtoReasonCodeEnum._(String name) : super(name);

  static BuiltSet<WithdrawEnrollmentDtoReasonCodeEnum> get values =>
      _$withdrawEnrollmentDtoReasonCodeEnumValues;
  static WithdrawEnrollmentDtoReasonCodeEnum valueOf(String name) =>
      _$withdrawEnrollmentDtoReasonCodeEnumValueOf(name);
}
