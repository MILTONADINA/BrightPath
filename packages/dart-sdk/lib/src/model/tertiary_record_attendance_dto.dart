//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_record_attendance_dto.g.dart';

/// TertiaryRecordAttendanceDto
///
/// Properties:
/// * [organizationId] - School (organization) leaf
/// * [intentId] - Client intent id for idempotent replay
/// * [registrationId]
/// * [status]
/// * [checkinEvidenceRef] - Attributable check-in evidence reference
/// * [supersedesId] - The attendance record this corrects
/// * [correctionReason] - Required for a correction
@BuiltValue()
abstract class TertiaryRecordAttendanceDto
    implements
        Built<TertiaryRecordAttendanceDto, TertiaryRecordAttendanceDtoBuilder> {
  /// School (organization) leaf
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for idempotent replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'registration_id')
  String get registrationId;

  @BuiltValueField(wireName: r'status')
  TertiaryRecordAttendanceDtoStatusEnum get status;
  // enum statusEnum {  PRESENT,  NOT_PRESENT,  };

  /// Attributable check-in evidence reference
  @BuiltValueField(wireName: r'checkin_evidence_ref')
  String get checkinEvidenceRef;

  /// The attendance record this corrects
  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  /// Required for a correction
  @BuiltValueField(wireName: r'correction_reason')
  String? get correctionReason;

  TertiaryRecordAttendanceDto._();

  factory TertiaryRecordAttendanceDto([
    void updates(TertiaryRecordAttendanceDtoBuilder b),
  ]) = _$TertiaryRecordAttendanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryRecordAttendanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryRecordAttendanceDto> get serializer =>
      _$TertiaryRecordAttendanceDtoSerializer();
}

class _$TertiaryRecordAttendanceDtoSerializer
    implements PrimitiveSerializer<TertiaryRecordAttendanceDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryRecordAttendanceDto,
    _$TertiaryRecordAttendanceDto,
  ];

  @override
  final String wireName = r'TertiaryRecordAttendanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryRecordAttendanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'registration_id';
    yield serializers.serialize(
      object.registrationId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(TertiaryRecordAttendanceDtoStatusEnum),
    );
    yield r'checkin_evidence_ref';
    yield serializers.serialize(
      object.checkinEvidenceRef,
      specifiedType: const FullType(String),
    );
    if (object.supersedesId != null) {
      yield r'supersedes_id';
      yield serializers.serialize(
        object.supersedesId,
        specifiedType: const FullType(String),
      );
    }
    if (object.correctionReason != null) {
      yield r'correction_reason';
      yield serializers.serialize(
        object.correctionReason,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryRecordAttendanceDto object, {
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
    required TertiaryRecordAttendanceDtoBuilder result,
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
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'registration_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registrationId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryRecordAttendanceDtoStatusEnum,
                    ),
                  )
                  as TertiaryRecordAttendanceDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'checkin_evidence_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.checkinEvidenceRef = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.supersedesId = valueDes;
          break;
        case r'correction_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.correctionReason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryRecordAttendanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryRecordAttendanceDtoBuilder();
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

class TertiaryRecordAttendanceDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PRESENT')
  static const TertiaryRecordAttendanceDtoStatusEnum PRESENT =
      _$tertiaryRecordAttendanceDtoStatusEnum_PRESENT;
  @BuiltValueEnumConst(wireName: r'NOT_PRESENT')
  static const TertiaryRecordAttendanceDtoStatusEnum NOT_PRESENT =
      _$tertiaryRecordAttendanceDtoStatusEnum_NOT_PRESENT;

  static Serializer<TertiaryRecordAttendanceDtoStatusEnum> get serializer =>
      _$tertiaryRecordAttendanceDtoStatusEnumSerializer;

  const TertiaryRecordAttendanceDtoStatusEnum._(String name) : super(name);

  static BuiltSet<TertiaryRecordAttendanceDtoStatusEnum> get values =>
      _$tertiaryRecordAttendanceDtoStatusEnumValues;
  static TertiaryRecordAttendanceDtoStatusEnum valueOf(String name) =>
      _$tertiaryRecordAttendanceDtoStatusEnumValueOf(name);
}
