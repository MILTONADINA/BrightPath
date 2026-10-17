//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timesheet_response_dto.g.dart';

/// TimesheetResponseDto
///
/// Properties:
/// * [id]
/// * [staffId]
/// * [periodStart]
/// * [periodEnd]
/// * [version]
/// * [state]
/// * [flags] - disputed_entries, leave_overlap, unresolved_days
/// * [entries] - One entry per day: status, proposed and approved minutes
/// * [approvedBy]
/// * [approvedAt]
/// * [priorVersionId]
/// * [replayed]
@BuiltValue()
abstract class TimesheetResponseDto
    implements Built<TimesheetResponseDto, TimesheetResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'period_start')
  Date get periodStart;

  @BuiltValueField(wireName: r'period_end')
  Date get periodEnd;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  TimesheetResponseDtoStateEnum get state;
  // enum stateEnum {  DRAFT,  CORRECTED,  APPROVED,  };

  /// disputed_entries, leave_overlap, unresolved_days
  @BuiltValueField(wireName: r'flags')
  BuiltMap<String, JsonObject?> get flags;

  /// One entry per day: status, proposed and approved minutes
  @BuiltValueField(wireName: r'entries')
  BuiltList<BuiltMap<String, JsonObject?>> get entries;

  @BuiltValueField(wireName: r'approved_by')
  JsonObject? get approvedBy;

  @BuiltValueField(wireName: r'approved_at')
  DateTime? get approvedAt;

  @BuiltValueField(wireName: r'prior_version_id')
  JsonObject? get priorVersionId;

  @BuiltValueField(wireName: r'replayed')
  bool? get replayed;

  TimesheetResponseDto._();

  factory TimesheetResponseDto([void updates(TimesheetResponseDtoBuilder b)]) =
      _$TimesheetResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimesheetResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimesheetResponseDto> get serializer =>
      _$TimesheetResponseDtoSerializer();
}

class _$TimesheetResponseDtoSerializer
    implements PrimitiveSerializer<TimesheetResponseDto> {
  @override
  final Iterable<Type> types = const [
    TimesheetResponseDto,
    _$TimesheetResponseDto,
  ];

  @override
  final String wireName = r'TimesheetResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimesheetResponseDto object, {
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
    yield r'period_start';
    yield serializers.serialize(
      object.periodStart,
      specifiedType: const FullType(Date),
    );
    yield r'period_end';
    yield serializers.serialize(
      object.periodEnd,
      specifiedType: const FullType(Date),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TimesheetResponseDtoStateEnum),
    );
    yield r'flags';
    yield serializers.serialize(
      object.flags,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'entries';
    yield serializers.serialize(
      object.entries,
      specifiedType: const FullType(BuiltList, [
        FullType(BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
      ]),
    );
    if (object.approvedBy != null) {
      yield r'approved_by';
      yield serializers.serialize(
        object.approvedBy,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.approvedAt != null) {
      yield r'approved_at';
      yield serializers.serialize(
        object.approvedAt,
        specifiedType: const FullType.nullable(DateTime),
      );
    }
    if (object.priorVersionId != null) {
      yield r'prior_version_id';
      yield serializers.serialize(
        object.priorVersionId,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.replayed != null) {
      yield r'replayed';
      yield serializers.serialize(
        object.replayed,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TimesheetResponseDto object, {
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
    required TimesheetResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'period_start':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.periodStart = valueDes;
          break;
        case r'period_end':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.periodEnd = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TimesheetResponseDtoStateEnum),
          ) as TimesheetResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'flags':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltMap, [
              FullType(String),
              FullType.nullable(JsonObject),
            ]),
          ) as BuiltMap<String, JsonObject?>;
          result.flags.replace(valueDes);
          break;
        case r'entries':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(BuiltMap, [
                FullType(String),
                FullType.nullable(JsonObject),
              ]),
            ]),
          ) as BuiltList<BuiltMap<String, JsonObject?>>;
          result.entries.replace(valueDes);
          break;
        case r'approved_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.approvedBy = valueDes;
          break;
        case r'approved_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.approvedAt = valueDes;
          break;
        case r'prior_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.priorVersionId = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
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
  TimesheetResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimesheetResponseDtoBuilder();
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

class TimesheetResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const TimesheetResponseDtoStateEnum DRAFT =
      _$timesheetResponseDtoStateEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'CORRECTED')
  static const TimesheetResponseDtoStateEnum CORRECTED =
      _$timesheetResponseDtoStateEnum_CORRECTED;
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const TimesheetResponseDtoStateEnum APPROVED =
      _$timesheetResponseDtoStateEnum_APPROVED;

  static Serializer<TimesheetResponseDtoStateEnum> get serializer =>
      _$timesheetResponseDtoStateEnumSerializer;

  const TimesheetResponseDtoStateEnum._(String name) : super(name);

  static BuiltSet<TimesheetResponseDtoStateEnum> get values =>
      _$timesheetResponseDtoStateEnumValues;
  static TimesheetResponseDtoStateEnum valueOf(String name) =>
      _$timesheetResponseDtoStateEnumValueOf(name);
}
