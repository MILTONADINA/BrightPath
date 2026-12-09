//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_work_leave_time_observation_response_dto.g.dart';

/// StaffWorkLeaveTimeObservationResponseDto
///
/// Properties:
/// * [id]
/// * [staffId]
/// * [source_]
/// * [direction]
/// * [observedAt]
/// * [workDate]
/// * [uncertaintySeconds]
/// * [state]
/// * [correctsId]
/// * [enteredBy]
/// * [entryReason]
/// * [deviceSkewMs]
/// * [recordedAt]
/// * [recordKind]
@BuiltValue()
abstract class StaffWorkLeaveTimeObservationResponseDto
    implements
        Built<
          StaffWorkLeaveTimeObservationResponseDto,
          StaffWorkLeaveTimeObservationResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'source')
  String get source_;

  @BuiltValueField(wireName: r'direction')
  String get direction;

  @BuiltValueField(wireName: r'observed_at')
  DateTime get observedAt;

  @BuiltValueField(wireName: r'work_date')
  Date get workDate;

  @BuiltValueField(wireName: r'uncertainty_seconds')
  num get uncertaintySeconds;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'corrects_id')
  String? get correctsId;

  @BuiltValueField(wireName: r'entered_by')
  String get enteredBy;

  @BuiltValueField(wireName: r'entry_reason')
  String? get entryReason;

  @BuiltValueField(wireName: r'device_skew_ms')
  num? get deviceSkewMs;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  @BuiltValueField(wireName: r'record_kind')
  StaffWorkLeaveTimeObservationResponseDtoRecordKindEnum get recordKind;
  // enum recordKindEnum {  OBSERVED,  };

  StaffWorkLeaveTimeObservationResponseDto._();

  factory StaffWorkLeaveTimeObservationResponseDto([
    void updates(StaffWorkLeaveTimeObservationResponseDtoBuilder b),
  ]) = _$StaffWorkLeaveTimeObservationResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffWorkLeaveTimeObservationResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffWorkLeaveTimeObservationResponseDto> get serializer =>
      _$StaffWorkLeaveTimeObservationResponseDtoSerializer();
}

class _$StaffWorkLeaveTimeObservationResponseDtoSerializer
    implements PrimitiveSerializer<StaffWorkLeaveTimeObservationResponseDto> {
  @override
  final Iterable<Type> types = const [
    StaffWorkLeaveTimeObservationResponseDto,
    _$StaffWorkLeaveTimeObservationResponseDto,
  ];

  @override
  final String wireName = r'StaffWorkLeaveTimeObservationResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffWorkLeaveTimeObservationResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(String),
    );
    yield r'direction';
    yield serializers.serialize(
      object.direction,
      specifiedType: const FullType(String),
    );
    yield r'observed_at';
    yield serializers.serialize(
      object.observedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'work_date';
    yield serializers.serialize(
      object.workDate,
      specifiedType: const FullType(Date),
    );
    yield r'uncertainty_seconds';
    yield serializers.serialize(
      object.uncertaintySeconds,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'corrects_id';
    yield object.correctsId == null
        ? null
        : serializers.serialize(
            object.correctsId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'entered_by';
    yield serializers.serialize(
      object.enteredBy,
      specifiedType: const FullType(String),
    );
    yield r'entry_reason';
    yield object.entryReason == null
        ? null
        : serializers.serialize(
            object.entryReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'device_skew_ms';
    yield object.deviceSkewMs == null
        ? null
        : serializers.serialize(
            object.deviceSkewMs,
            specifiedType: const FullType.nullable(num),
          );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'record_kind';
    yield serializers.serialize(
      object.recordKind,
      specifiedType: const FullType(
        StaffWorkLeaveTimeObservationResponseDtoRecordKindEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffWorkLeaveTimeObservationResponseDto object, {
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
    required StaffWorkLeaveTimeObservationResponseDtoBuilder result,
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
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.source_ = valueDes;
          break;
        case r'direction':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.direction = valueDes;
          break;
        case r'observed_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.observedAt = valueDes;
          break;
        case r'work_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.workDate = valueDes;
          break;
        case r'uncertainty_seconds':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.uncertaintySeconds = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'corrects_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctsId = valueDes;
          break;
        case r'entered_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.enteredBy = valueDes;
          break;
        case r'entry_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.entryReason = valueDes;
          break;
        case r'device_skew_ms':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.deviceSkewMs = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        case r'record_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StaffWorkLeaveTimeObservationResponseDtoRecordKindEnum,
                    ),
                  )
                  as StaffWorkLeaveTimeObservationResponseDtoRecordKindEnum;
          result.recordKind = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffWorkLeaveTimeObservationResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffWorkLeaveTimeObservationResponseDtoBuilder();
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

class StaffWorkLeaveTimeObservationResponseDtoRecordKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OBSERVED')
  static const StaffWorkLeaveTimeObservationResponseDtoRecordKindEnum OBSERVED =
      _$staffWorkLeaveTimeObservationResponseDtoRecordKindEnum_OBSERVED;

  static Serializer<StaffWorkLeaveTimeObservationResponseDtoRecordKindEnum>
  get serializer =>
      _$staffWorkLeaveTimeObservationResponseDtoRecordKindEnumSerializer;

  const StaffWorkLeaveTimeObservationResponseDtoRecordKindEnum._(String name)
    : super(name);

  static BuiltSet<StaffWorkLeaveTimeObservationResponseDtoRecordKindEnum>
  get values => _$staffWorkLeaveTimeObservationResponseDtoRecordKindEnumValues;
  static StaffWorkLeaveTimeObservationResponseDtoRecordKindEnum valueOf(
    String name,
  ) => _$staffWorkLeaveTimeObservationResponseDtoRecordKindEnumValueOf(name);
}
