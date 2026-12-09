//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_session_batch_response_dto.g.dart';

/// TertiaryAttendanceSessionBatchResponseDto
///
/// Properties:
/// * [batchId]
/// * [offeringId]
/// * [periodId]
/// * [timetableVersion]
/// * [status]
/// * [replayed] - True when the original committed identity was returned
@BuiltValue()
abstract class TertiaryAttendanceSessionBatchResponseDto
    implements
        Built<
          TertiaryAttendanceSessionBatchResponseDto,
          TertiaryAttendanceSessionBatchResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'batch_id')
  String get batchId;

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'period_id')
  String get periodId;

  @BuiltValueField(wireName: r'timetable_version')
  num get timetableVersion;

  @BuiltValueField(wireName: r'status')
  TertiaryAttendanceSessionBatchResponseDtoStatusEnum get status;
  // enum statusEnum {  draft,  };

  /// True when the original committed identity was returned
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  TertiaryAttendanceSessionBatchResponseDto._();

  factory TertiaryAttendanceSessionBatchResponseDto([
    void updates(TertiaryAttendanceSessionBatchResponseDtoBuilder b),
  ]) = _$TertiaryAttendanceSessionBatchResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceSessionBatchResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceSessionBatchResponseDto> get serializer =>
      _$TertiaryAttendanceSessionBatchResponseDtoSerializer();
}

class _$TertiaryAttendanceSessionBatchResponseDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceSessionBatchResponseDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceSessionBatchResponseDto,
    _$TertiaryAttendanceSessionBatchResponseDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceSessionBatchResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceSessionBatchResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'batch_id';
    yield serializers.serialize(
      object.batchId,
      specifiedType: const FullType(String),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'period_id';
    yield serializers.serialize(
      object.periodId,
      specifiedType: const FullType(String),
    );
    yield r'timetable_version';
    yield serializers.serialize(
      object.timetableVersion,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        TertiaryAttendanceSessionBatchResponseDtoStatusEnum,
      ),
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
    TertiaryAttendanceSessionBatchResponseDto object, {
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
    required TertiaryAttendanceSessionBatchResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'batch_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.batchId = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'period_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodId = valueDes;
          break;
        case r'timetable_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.timetableVersion = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceSessionBatchResponseDtoStatusEnum,
                    ),
                  )
                  as TertiaryAttendanceSessionBatchResponseDtoStatusEnum;
          result.status = valueDes;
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
  TertiaryAttendanceSessionBatchResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceSessionBatchResponseDtoBuilder();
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

class TertiaryAttendanceSessionBatchResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'draft')
  static const TertiaryAttendanceSessionBatchResponseDtoStatusEnum draft =
      _$tertiaryAttendanceSessionBatchResponseDtoStatusEnum_draft;

  static Serializer<TertiaryAttendanceSessionBatchResponseDtoStatusEnum>
  get serializer =>
      _$tertiaryAttendanceSessionBatchResponseDtoStatusEnumSerializer;

  const TertiaryAttendanceSessionBatchResponseDtoStatusEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendanceSessionBatchResponseDtoStatusEnum>
  get values => _$tertiaryAttendanceSessionBatchResponseDtoStatusEnumValues;
  static TertiaryAttendanceSessionBatchResponseDtoStatusEnum valueOf(
    String name,
  ) => _$tertiaryAttendanceSessionBatchResponseDtoStatusEnumValueOf(name);
}
