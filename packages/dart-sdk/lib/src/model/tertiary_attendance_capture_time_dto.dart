//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_capture_time_dto.g.dart';

/// TertiaryAttendanceCaptureTimeDto
///
/// Properties:
/// * [capturedAtUtc] - Device-claimed instant (UTC)
/// * [receivedAtUtc] - Authoritative server receipt instant (UTC)
/// * [localDate] - School-local calendar date of the capture
/// * [localTime] - School-local wall time of the capture
/// * [timezone] - IANA timezone of the session
/// * [calendarVersion] - Calendar version the session was published against
/// * [captureSource]
/// * [captureAuthoritative] - Capture time is never authoritative
/// * [receiptAuthoritative] - Receipt time is the authoritative instant
@BuiltValue()
abstract class TertiaryAttendanceCaptureTimeDto
    implements
        Built<
          TertiaryAttendanceCaptureTimeDto,
          TertiaryAttendanceCaptureTimeDtoBuilder
        > {
  /// Device-claimed instant (UTC)
  @BuiltValueField(wireName: r'captured_at_utc')
  DateTime get capturedAtUtc;

  /// Authoritative server receipt instant (UTC)
  @BuiltValueField(wireName: r'received_at_utc')
  DateTime get receivedAtUtc;

  /// School-local calendar date of the capture
  @BuiltValueField(wireName: r'local_date')
  Date get localDate;

  /// School-local wall time of the capture
  @BuiltValueField(wireName: r'local_time')
  String get localTime;

  /// IANA timezone of the session
  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  /// Calendar version the session was published against
  @BuiltValueField(wireName: r'calendar_version')
  String get calendarVersion;

  @BuiltValueField(wireName: r'capture_source')
  TertiaryAttendanceCaptureTimeDtoCaptureSourceEnum get captureSource;
  // enum captureSourceEnum {  manual,  qr,  nfc,  biometric,  };

  /// Capture time is never authoritative
  @BuiltValueField(wireName: r'capture_authoritative')
  bool get captureAuthoritative;

  /// Receipt time is the authoritative instant
  @BuiltValueField(wireName: r'receipt_authoritative')
  bool get receiptAuthoritative;

  TertiaryAttendanceCaptureTimeDto._();

  factory TertiaryAttendanceCaptureTimeDto([
    void updates(TertiaryAttendanceCaptureTimeDtoBuilder b),
  ]) = _$TertiaryAttendanceCaptureTimeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceCaptureTimeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceCaptureTimeDto> get serializer =>
      _$TertiaryAttendanceCaptureTimeDtoSerializer();
}

class _$TertiaryAttendanceCaptureTimeDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceCaptureTimeDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceCaptureTimeDto,
    _$TertiaryAttendanceCaptureTimeDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceCaptureTimeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceCaptureTimeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'captured_at_utc';
    yield serializers.serialize(
      object.capturedAtUtc,
      specifiedType: const FullType(DateTime),
    );
    yield r'received_at_utc';
    yield serializers.serialize(
      object.receivedAtUtc,
      specifiedType: const FullType(DateTime),
    );
    yield r'local_date';
    yield serializers.serialize(
      object.localDate,
      specifiedType: const FullType(Date),
    );
    yield r'local_time';
    yield serializers.serialize(
      object.localTime,
      specifiedType: const FullType(String),
    );
    yield r'timezone';
    yield serializers.serialize(
      object.timezone,
      specifiedType: const FullType(String),
    );
    yield r'calendar_version';
    yield serializers.serialize(
      object.calendarVersion,
      specifiedType: const FullType(String),
    );
    yield r'capture_source';
    yield serializers.serialize(
      object.captureSource,
      specifiedType: const FullType(
        TertiaryAttendanceCaptureTimeDtoCaptureSourceEnum,
      ),
    );
    yield r'capture_authoritative';
    yield serializers.serialize(
      object.captureAuthoritative,
      specifiedType: const FullType(bool),
    );
    yield r'receipt_authoritative';
    yield serializers.serialize(
      object.receiptAuthoritative,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceCaptureTimeDto object, {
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
    required TertiaryAttendanceCaptureTimeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'captured_at_utc':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.capturedAtUtc = valueDes;
          break;
        case r'received_at_utc':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.receivedAtUtc = valueDes;
          break;
        case r'local_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.localDate = valueDes;
          break;
        case r'local_time':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localTime = valueDes;
          break;
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezone = valueDes;
          break;
        case r'calendar_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.calendarVersion = valueDes;
          break;
        case r'capture_source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceCaptureTimeDtoCaptureSourceEnum,
                    ),
                  )
                  as TertiaryAttendanceCaptureTimeDtoCaptureSourceEnum;
          result.captureSource = valueDes;
          break;
        case r'capture_authoritative':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.captureAuthoritative = valueDes;
          break;
        case r'receipt_authoritative':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.receiptAuthoritative = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceCaptureTimeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceCaptureTimeDtoBuilder();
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

class TertiaryAttendanceCaptureTimeDtoCaptureSourceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'manual')
  static const TertiaryAttendanceCaptureTimeDtoCaptureSourceEnum manual =
      _$tertiaryAttendanceCaptureTimeDtoCaptureSourceEnum_manual;
  @BuiltValueEnumConst(wireName: r'qr')
  static const TertiaryAttendanceCaptureTimeDtoCaptureSourceEnum qr =
      _$tertiaryAttendanceCaptureTimeDtoCaptureSourceEnum_qr;
  @BuiltValueEnumConst(wireName: r'nfc')
  static const TertiaryAttendanceCaptureTimeDtoCaptureSourceEnum nfc =
      _$tertiaryAttendanceCaptureTimeDtoCaptureSourceEnum_nfc;
  @BuiltValueEnumConst(wireName: r'biometric')
  static const TertiaryAttendanceCaptureTimeDtoCaptureSourceEnum biometric =
      _$tertiaryAttendanceCaptureTimeDtoCaptureSourceEnum_biometric;

  static Serializer<TertiaryAttendanceCaptureTimeDtoCaptureSourceEnum>
  get serializer =>
      _$tertiaryAttendanceCaptureTimeDtoCaptureSourceEnumSerializer;

  const TertiaryAttendanceCaptureTimeDtoCaptureSourceEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendanceCaptureTimeDtoCaptureSourceEnum>
  get values => _$tertiaryAttendanceCaptureTimeDtoCaptureSourceEnumValues;
  static TertiaryAttendanceCaptureTimeDtoCaptureSourceEnum valueOf(
    String name,
  ) => _$tertiaryAttendanceCaptureTimeDtoCaptureSourceEnumValueOf(name);
}
