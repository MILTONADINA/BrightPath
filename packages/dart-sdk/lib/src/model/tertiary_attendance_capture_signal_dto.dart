//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_capture_signal_dto.g.dart';

/// TertiaryAttendanceCaptureSignalDto
///
/// Properties:
/// * [organizationId] - ADR-006 leaf school of the session
/// * [method] - Capture method. Manual is the only baseline; QR, NFC and biometric are separate operations and are denied while unapproved.
/// * [learnerId] - Learner the signal claims to be about
/// * [capturedAt] - Device-claimed capture instant. Retained as non-authoritative provenance; never used as receipt time.
/// * [intentId] - Client operation identity, bound with the Idempotency-Key header
@BuiltValue()
abstract class TertiaryAttendanceCaptureSignalDto
    implements
        Built<
          TertiaryAttendanceCaptureSignalDto,
          TertiaryAttendanceCaptureSignalDtoBuilder
        > {
  /// ADR-006 leaf school of the session
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Capture method. Manual is the only baseline; QR, NFC and biometric are separate operations and are denied while unapproved.
  @BuiltValueField(wireName: r'method')
  TertiaryAttendanceCaptureSignalDtoMethodEnum get method;
  // enum methodEnum {  manual,  qr,  nfc,  biometric,  };

  /// Learner the signal claims to be about
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  /// Device-claimed capture instant. Retained as non-authoritative provenance; never used as receipt time.
  @BuiltValueField(wireName: r'captured_at')
  DateTime get capturedAt;

  /// Client operation identity, bound with the Idempotency-Key header
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TertiaryAttendanceCaptureSignalDto._();

  factory TertiaryAttendanceCaptureSignalDto([
    void updates(TertiaryAttendanceCaptureSignalDtoBuilder b),
  ]) = _$TertiaryAttendanceCaptureSignalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceCaptureSignalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceCaptureSignalDto> get serializer =>
      _$TertiaryAttendanceCaptureSignalDtoSerializer();
}

class _$TertiaryAttendanceCaptureSignalDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceCaptureSignalDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceCaptureSignalDto,
    _$TertiaryAttendanceCaptureSignalDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceCaptureSignalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceCaptureSignalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'method';
    yield serializers.serialize(
      object.method,
      specifiedType: const FullType(
        TertiaryAttendanceCaptureSignalDtoMethodEnum,
      ),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'captured_at';
    yield serializers.serialize(
      object.capturedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceCaptureSignalDto object, {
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
    required TertiaryAttendanceCaptureSignalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceCaptureSignalDtoMethodEnum,
                    ),
                  )
                  as TertiaryAttendanceCaptureSignalDtoMethodEnum;
          result.method = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'captured_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.capturedAt = valueDes;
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
  TertiaryAttendanceCaptureSignalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceCaptureSignalDtoBuilder();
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

class TertiaryAttendanceCaptureSignalDtoMethodEnum extends EnumClass {
  /// Capture method. Manual is the only baseline; QR, NFC and biometric are separate operations and are denied while unapproved.
  @BuiltValueEnumConst(wireName: r'manual')
  static const TertiaryAttendanceCaptureSignalDtoMethodEnum manual =
      _$tertiaryAttendanceCaptureSignalDtoMethodEnum_manual;

  /// Capture method. Manual is the only baseline; QR, NFC and biometric are separate operations and are denied while unapproved.
  @BuiltValueEnumConst(wireName: r'qr')
  static const TertiaryAttendanceCaptureSignalDtoMethodEnum qr =
      _$tertiaryAttendanceCaptureSignalDtoMethodEnum_qr;

  /// Capture method. Manual is the only baseline; QR, NFC and biometric are separate operations and are denied while unapproved.
  @BuiltValueEnumConst(wireName: r'nfc')
  static const TertiaryAttendanceCaptureSignalDtoMethodEnum nfc =
      _$tertiaryAttendanceCaptureSignalDtoMethodEnum_nfc;

  /// Capture method. Manual is the only baseline; QR, NFC and biometric are separate operations and are denied while unapproved.
  @BuiltValueEnumConst(wireName: r'biometric')
  static const TertiaryAttendanceCaptureSignalDtoMethodEnum biometric =
      _$tertiaryAttendanceCaptureSignalDtoMethodEnum_biometric;

  static Serializer<TertiaryAttendanceCaptureSignalDtoMethodEnum>
  get serializer => _$tertiaryAttendanceCaptureSignalDtoMethodEnumSerializer;

  const TertiaryAttendanceCaptureSignalDtoMethodEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendanceCaptureSignalDtoMethodEnum> get values =>
      _$tertiaryAttendanceCaptureSignalDtoMethodEnumValues;
  static TertiaryAttendanceCaptureSignalDtoMethodEnum valueOf(String name) =>
      _$tertiaryAttendanceCaptureSignalDtoMethodEnumValueOf(name);
}
