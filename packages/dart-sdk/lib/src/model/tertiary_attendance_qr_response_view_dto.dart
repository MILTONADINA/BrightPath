//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_qr_response_view_dto.g.dart';

/// TertiaryAttendanceQrResponseViewDto
///
/// Properties:
/// * [signalId] - Attributable evidence row; retained for every outcome
/// * [outcome] - review = typed check-in signal awaiting review; never presence
/// * [code]
/// * [reason]
/// * [recordsPresence] - Always false: a QR response never records presence
/// * [correctionPreserved] - True when a lecturer correction exists and is preserved
/// * [riskFlag] - Risk flag carried into review
/// * [receivedAt] - Authoritative server receipt instant
@BuiltValue()
abstract class TertiaryAttendanceQrResponseViewDto
    implements
        Built<
          TertiaryAttendanceQrResponseViewDto,
          TertiaryAttendanceQrResponseViewDtoBuilder
        > {
  /// Attributable evidence row; retained for every outcome
  @BuiltValueField(wireName: r'signal_id')
  String get signalId;

  /// review = typed check-in signal awaiting review; never presence
  @BuiltValueField(wireName: r'outcome')
  TertiaryAttendanceQrResponseViewDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  review,  rejected,  };

  @BuiltValueField(wireName: r'code')
  String? get code;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Always false: a QR response never records presence
  @BuiltValueField(wireName: r'records_presence')
  bool get recordsPresence;

  /// True when a lecturer correction exists and is preserved
  @BuiltValueField(wireName: r'correction_preserved')
  bool? get correctionPreserved;

  /// Risk flag carried into review
  @BuiltValueField(wireName: r'risk_flag')
  bool? get riskFlag;

  /// Authoritative server receipt instant
  @BuiltValueField(wireName: r'received_at')
  DateTime get receivedAt;

  TertiaryAttendanceQrResponseViewDto._();

  factory TertiaryAttendanceQrResponseViewDto([
    void updates(TertiaryAttendanceQrResponseViewDtoBuilder b),
  ]) = _$TertiaryAttendanceQrResponseViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceQrResponseViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceQrResponseViewDto> get serializer =>
      _$TertiaryAttendanceQrResponseViewDtoSerializer();
}

class _$TertiaryAttendanceQrResponseViewDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceQrResponseViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceQrResponseViewDto,
    _$TertiaryAttendanceQrResponseViewDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceQrResponseViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceQrResponseViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'signal_id';
    yield serializers.serialize(
      object.signalId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(
        TertiaryAttendanceQrResponseViewDtoOutcomeEnum,
      ),
    );
    yield r'code';
    yield object.code == null
        ? null
        : serializers.serialize(
            object.code,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'records_presence';
    yield serializers.serialize(
      object.recordsPresence,
      specifiedType: const FullType(bool),
    );
    yield r'correction_preserved';
    yield object.correctionPreserved == null
        ? null
        : serializers.serialize(
            object.correctionPreserved,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'risk_flag';
    yield object.riskFlag == null
        ? null
        : serializers.serialize(
            object.riskFlag,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'received_at';
    yield serializers.serialize(
      object.receivedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceQrResponseViewDto object, {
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
    required TertiaryAttendanceQrResponseViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'signal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.signalId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceQrResponseViewDtoOutcomeEnum,
                    ),
                  )
                  as TertiaryAttendanceQrResponseViewDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.code = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'records_presence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.recordsPresence = valueDes;
          break;
        case r'correction_preserved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.correctionPreserved = valueDes;
          break;
        case r'risk_flag':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.riskFlag = valueDes;
          break;
        case r'received_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.receivedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceQrResponseViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceQrResponseViewDtoBuilder();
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

class TertiaryAttendanceQrResponseViewDtoOutcomeEnum extends EnumClass {
  /// review = typed check-in signal awaiting review; never presence
  @BuiltValueEnumConst(wireName: r'review')
  static const TertiaryAttendanceQrResponseViewDtoOutcomeEnum review =
      _$tertiaryAttendanceQrResponseViewDtoOutcomeEnum_review;

  /// review = typed check-in signal awaiting review; never presence
  @BuiltValueEnumConst(wireName: r'rejected')
  static const TertiaryAttendanceQrResponseViewDtoOutcomeEnum rejected =
      _$tertiaryAttendanceQrResponseViewDtoOutcomeEnum_rejected;

  static Serializer<TertiaryAttendanceQrResponseViewDtoOutcomeEnum>
  get serializer => _$tertiaryAttendanceQrResponseViewDtoOutcomeEnumSerializer;

  const TertiaryAttendanceQrResponseViewDtoOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendanceQrResponseViewDtoOutcomeEnum> get values =>
      _$tertiaryAttendanceQrResponseViewDtoOutcomeEnumValues;
  static TertiaryAttendanceQrResponseViewDtoOutcomeEnum valueOf(String name) =>
      _$tertiaryAttendanceQrResponseViewDtoOutcomeEnumValueOf(name);
}
