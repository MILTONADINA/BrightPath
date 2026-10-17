//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'schedule_version_response_dto.g.dart';

/// ScheduleVersionResponseDto
///
/// Properties:
/// * [id]
/// * [staffId]
/// * [version]
/// * [status]
/// * [effectiveFrom]
/// * [effectiveTo]
/// * [shifts] - Planned shifts only: weekday, starts_at, ends_at
/// * [noticeRef]
/// * [publishedAt]
/// * [replayed]
@BuiltValue()
abstract class ScheduleVersionResponseDto
    implements
        Built<ScheduleVersionResponseDto, ScheduleVersionResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'status')
  ScheduleVersionResponseDtoStatusEnum get status;
  // enum statusEnum {  DRAFT,  PUBLISHED,  };

  @BuiltValueField(wireName: r'effective_from')
  Date get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  Date? get effectiveTo;

  /// Planned shifts only: weekday, starts_at, ends_at
  @BuiltValueField(wireName: r'shifts')
  BuiltList<BuiltMap<String, JsonObject?>> get shifts;

  @BuiltValueField(wireName: r'notice_ref')
  JsonObject? get noticeRef;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'replayed')
  bool? get replayed;

  ScheduleVersionResponseDto._();

  factory ScheduleVersionResponseDto([
    void updates(ScheduleVersionResponseDtoBuilder b),
  ]) = _$ScheduleVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ScheduleVersionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ScheduleVersionResponseDto> get serializer =>
      _$ScheduleVersionResponseDtoSerializer();
}

class _$ScheduleVersionResponseDtoSerializer
    implements PrimitiveSerializer<ScheduleVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    ScheduleVersionResponseDto,
    _$ScheduleVersionResponseDto,
  ];

  @override
  final String wireName = r'ScheduleVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ScheduleVersionResponseDto object, {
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
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(ScheduleVersionResponseDtoStatusEnum),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(Date),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType.nullable(Date),
      );
    }
    yield r'shifts';
    yield serializers.serialize(
      object.shifts,
      specifiedType: const FullType(BuiltList, [
        FullType(BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
      ]),
    );
    if (object.noticeRef != null) {
      yield r'notice_ref';
      yield serializers.serialize(
        object.noticeRef,
        specifiedType: const FullType.nullable(JsonObject),
      );
    }
    if (object.publishedAt != null) {
      yield r'published_at';
      yield serializers.serialize(
        object.publishedAt,
        specifiedType: const FullType.nullable(DateTime),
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
    ScheduleVersionResponseDto object, {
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
    required ScheduleVersionResponseDtoBuilder result,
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
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(ScheduleVersionResponseDtoStatusEnum),
          ) as ScheduleVersionResponseDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        case r'shifts':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(BuiltMap, [
                FullType(String),
                FullType.nullable(JsonObject),
              ]),
            ]),
          ) as BuiltList<BuiltMap<String, JsonObject?>>;
          result.shifts.replace(valueDes);
          break;
        case r'notice_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.noticeRef = valueDes;
          break;
        case r'published_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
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
  ScheduleVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ScheduleVersionResponseDtoBuilder();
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

class ScheduleVersionResponseDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const ScheduleVersionResponseDtoStatusEnum DRAFT =
      _$scheduleVersionResponseDtoStatusEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'PUBLISHED')
  static const ScheduleVersionResponseDtoStatusEnum PUBLISHED =
      _$scheduleVersionResponseDtoStatusEnum_PUBLISHED;

  static Serializer<ScheduleVersionResponseDtoStatusEnum> get serializer =>
      _$scheduleVersionResponseDtoStatusEnumSerializer;

  const ScheduleVersionResponseDtoStatusEnum._(String name) : super(name);

  static BuiltSet<ScheduleVersionResponseDtoStatusEnum> get values =>
      _$scheduleVersionResponseDtoStatusEnumValues;
  static ScheduleVersionResponseDtoStatusEnum valueOf(String name) =>
      _$scheduleVersionResponseDtoStatusEnumValueOf(name);
}
