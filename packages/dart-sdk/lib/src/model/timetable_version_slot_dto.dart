//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_slot_dto.g.dart';

/// TimetableVersionSlotDto
///
/// Properties:
/// * [classSectionId]
/// * [subjectId]
/// * [offeringVersionId]
/// * [localDay] - ISO weekday, Monday = 1
/// * [localStart]
/// * [localEnd]
/// * [localDateFrom]
/// * [localDateTo]
/// * [roomId]
/// * [staffIds]
/// * [cohortIds]
/// * [resourceIds]
@BuiltValue()
abstract class TimetableVersionSlotDto
    implements Built<TimetableVersionSlotDto, TimetableVersionSlotDtoBuilder> {
  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'offering_version_id')
  String? get offeringVersionId;

  /// ISO weekday, Monday = 1
  @BuiltValueField(wireName: r'local_day')
  num get localDay;

  @BuiltValueField(wireName: r'local_start')
  String get localStart;

  @BuiltValueField(wireName: r'local_end')
  String get localEnd;

  @BuiltValueField(wireName: r'local_date_from')
  String get localDateFrom;

  @BuiltValueField(wireName: r'local_date_to')
  String get localDateTo;

  @BuiltValueField(wireName: r'room_id')
  String? get roomId;

  @BuiltValueField(wireName: r'staff_ids')
  BuiltList<String> get staffIds;

  @BuiltValueField(wireName: r'cohort_ids')
  BuiltList<String>? get cohortIds;

  @BuiltValueField(wireName: r'resource_ids')
  BuiltList<String>? get resourceIds;

  TimetableVersionSlotDto._();

  factory TimetableVersionSlotDto([
    void updates(TimetableVersionSlotDtoBuilder b),
  ]) = _$TimetableVersionSlotDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionSlotDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionSlotDto> get serializer =>
      _$TimetableVersionSlotDtoSerializer();
}

class _$TimetableVersionSlotDtoSerializer
    implements PrimitiveSerializer<TimetableVersionSlotDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionSlotDto,
    _$TimetableVersionSlotDto,
  ];

  @override
  final String wireName = r'TimetableVersionSlotDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionSlotDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'class_section_id';
    yield serializers.serialize(
      object.classSectionId,
      specifiedType: const FullType(String),
    );
    yield r'subject_id';
    yield serializers.serialize(
      object.subjectId,
      specifiedType: const FullType(String),
    );
    if (object.offeringVersionId != null) {
      yield r'offering_version_id';
      yield serializers.serialize(
        object.offeringVersionId,
        specifiedType: const FullType(String),
      );
    }
    yield r'local_day';
    yield serializers.serialize(
      object.localDay,
      specifiedType: const FullType(num),
    );
    yield r'local_start';
    yield serializers.serialize(
      object.localStart,
      specifiedType: const FullType(String),
    );
    yield r'local_end';
    yield serializers.serialize(
      object.localEnd,
      specifiedType: const FullType(String),
    );
    yield r'local_date_from';
    yield serializers.serialize(
      object.localDateFrom,
      specifiedType: const FullType(String),
    );
    yield r'local_date_to';
    yield serializers.serialize(
      object.localDateTo,
      specifiedType: const FullType(String),
    );
    if (object.roomId != null) {
      yield r'room_id';
      yield serializers.serialize(
        object.roomId,
        specifiedType: const FullType(String),
      );
    }
    yield r'staff_ids';
    yield serializers.serialize(
      object.staffIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.cohortIds != null) {
      yield r'cohort_ids';
      yield serializers.serialize(
        object.cohortIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.resourceIds != null) {
      yield r'resource_ids';
      yield serializers.serialize(
        object.resourceIds,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionSlotDto object, {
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
    required TimetableVersionSlotDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'class_section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classSectionId = valueDes;
          break;
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectId = valueDes;
          break;
        case r'offering_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringVersionId = valueDes;
          break;
        case r'local_day':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.localDay = valueDes;
          break;
        case r'local_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localStart = valueDes;
          break;
        case r'local_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localEnd = valueDes;
          break;
        case r'local_date_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localDateFrom = valueDes;
          break;
        case r'local_date_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.localDateTo = valueDes;
          break;
        case r'room_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.roomId = valueDes;
          break;
        case r'staff_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.staffIds.replace(valueDes);
          break;
        case r'cohort_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.cohortIds.replace(valueDes);
          break;
        case r'resource_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.resourceIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableVersionSlotDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionSlotDtoBuilder();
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
