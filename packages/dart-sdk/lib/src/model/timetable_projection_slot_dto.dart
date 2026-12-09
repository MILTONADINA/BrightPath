//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_projection_slot_dto.g.dart';

/// TimetableProjectionSlotDto
///
/// Properties:
/// * [slotNo]
/// * [classSectionId]
/// * [subjectId]
/// * [localDay]
/// * [localStart]
/// * [localEnd]
/// * [localDateFrom]
/// * [localDateTo]
/// * [roomId]
/// * [staffIds]
/// * [dstAffected]
/// * [clash] - personal_registration only: overlaps another learner slot
/// * [clashExcepted] - personal_registration only: every overlap is a recorded exception
@BuiltValue()
abstract class TimetableProjectionSlotDto
    implements
        Built<TimetableProjectionSlotDto, TimetableProjectionSlotDtoBuilder> {
  @BuiltValueField(wireName: r'slot_no')
  int get slotNo;

  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  @BuiltValueField(wireName: r'local_day')
  int get localDay;

  @BuiltValueField(wireName: r'local_start')
  String get localStart;

  @BuiltValueField(wireName: r'local_end')
  String get localEnd;

  @BuiltValueField(wireName: r'local_date_from')
  Date get localDateFrom;

  @BuiltValueField(wireName: r'local_date_to')
  Date get localDateTo;

  @BuiltValueField(wireName: r'room_id')
  String? get roomId;

  @BuiltValueField(wireName: r'staff_ids')
  BuiltList<String> get staffIds;

  @BuiltValueField(wireName: r'dst_affected')
  bool get dstAffected;

  /// personal_registration only: overlaps another learner slot
  @BuiltValueField(wireName: r'clash')
  bool? get clash;

  /// personal_registration only: every overlap is a recorded exception
  @BuiltValueField(wireName: r'clash_excepted')
  bool? get clashExcepted;

  TimetableProjectionSlotDto._();

  factory TimetableProjectionSlotDto([
    void updates(TimetableProjectionSlotDtoBuilder b),
  ]) = _$TimetableProjectionSlotDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableProjectionSlotDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableProjectionSlotDto> get serializer =>
      _$TimetableProjectionSlotDtoSerializer();
}

class _$TimetableProjectionSlotDtoSerializer
    implements PrimitiveSerializer<TimetableProjectionSlotDto> {
  @override
  final Iterable<Type> types = const [
    TimetableProjectionSlotDto,
    _$TimetableProjectionSlotDto,
  ];

  @override
  final String wireName = r'TimetableProjectionSlotDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableProjectionSlotDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'slot_no';
    yield serializers.serialize(
      object.slotNo,
      specifiedType: const FullType(int),
    );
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
    yield r'local_day';
    yield serializers.serialize(
      object.localDay,
      specifiedType: const FullType(int),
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
      specifiedType: const FullType(Date),
    );
    yield r'local_date_to';
    yield serializers.serialize(
      object.localDateTo,
      specifiedType: const FullType(Date),
    );
    yield r'room_id';
    yield object.roomId == null
        ? null
        : serializers.serialize(
            object.roomId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'staff_ids';
    yield serializers.serialize(
      object.staffIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'dst_affected';
    yield serializers.serialize(
      object.dstAffected,
      specifiedType: const FullType(bool),
    );
    if (object.clash != null) {
      yield r'clash';
      yield serializers.serialize(
        object.clash,
        specifiedType: const FullType(bool),
      );
    }
    if (object.clashExcepted != null) {
      yield r'clash_excepted';
      yield serializers.serialize(
        object.clashExcepted,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableProjectionSlotDto object, {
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
    required TimetableProjectionSlotDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'slot_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.slotNo = valueDes;
          break;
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
        case r'local_day':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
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
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.localDateFrom = valueDes;
          break;
        case r'local_date_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.localDateTo = valueDes;
          break;
        case r'room_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
        case r'dst_affected':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.dstAffected = valueDes;
          break;
        case r'clash':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.clash = valueDes;
          break;
        case r'clash_excepted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.clashExcepted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableProjectionSlotDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableProjectionSlotDtoBuilder();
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
