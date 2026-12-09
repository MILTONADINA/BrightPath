//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_version_current_slot_dto.g.dart';

/// TimetableVersionCurrentSlotDto
///
/// Properties:
/// * [slotNo]
/// * [classSectionId]
/// * [subjectId]
/// * [subjectName] - Subject name; null when it is not resolvable inside the caller school
/// * [localDay]
/// * [localStart]
/// * [localEnd]
/// * [localDateFrom]
/// * [localDateTo]
/// * [roomId]
/// * [roomName] - Room name; null when there is no room or it is not a room of the caller school
/// * [staffIds]
/// * [dstAffected] - A clock change falls inside the date range
@BuiltValue()
abstract class TimetableVersionCurrentSlotDto
    implements
        Built<
          TimetableVersionCurrentSlotDto,
          TimetableVersionCurrentSlotDtoBuilder
        > {
  @BuiltValueField(wireName: r'slot_no')
  num get slotNo;

  @BuiltValueField(wireName: r'class_section_id')
  String get classSectionId;

  @BuiltValueField(wireName: r'subject_id')
  String get subjectId;

  /// Subject name; null when it is not resolvable inside the caller school
  @BuiltValueField(wireName: r'subject_name')
  String? get subjectName;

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

  /// Room name; null when there is no room or it is not a room of the caller school
  @BuiltValueField(wireName: r'room_name')
  String? get roomName;

  @BuiltValueField(wireName: r'staff_ids')
  BuiltList<String> get staffIds;

  /// A clock change falls inside the date range
  @BuiltValueField(wireName: r'dst_affected')
  bool get dstAffected;

  TimetableVersionCurrentSlotDto._();

  factory TimetableVersionCurrentSlotDto([
    void updates(TimetableVersionCurrentSlotDtoBuilder b),
  ]) = _$TimetableVersionCurrentSlotDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableVersionCurrentSlotDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableVersionCurrentSlotDto> get serializer =>
      _$TimetableVersionCurrentSlotDtoSerializer();
}

class _$TimetableVersionCurrentSlotDtoSerializer
    implements PrimitiveSerializer<TimetableVersionCurrentSlotDto> {
  @override
  final Iterable<Type> types = const [
    TimetableVersionCurrentSlotDto,
    _$TimetableVersionCurrentSlotDto,
  ];

  @override
  final String wireName = r'TimetableVersionCurrentSlotDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableVersionCurrentSlotDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'slot_no';
    yield serializers.serialize(
      object.slotNo,
      specifiedType: const FullType(num),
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
    yield r'subject_name';
    yield object.subjectName == null
        ? null
        : serializers.serialize(
            object.subjectName,
            specifiedType: const FullType.nullable(String),
          );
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
    yield r'room_id';
    yield object.roomId == null
        ? null
        : serializers.serialize(
            object.roomId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'room_name';
    yield object.roomName == null
        ? null
        : serializers.serialize(
            object.roomName,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableVersionCurrentSlotDto object, {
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
    required TimetableVersionCurrentSlotDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'slot_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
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
        case r'subject_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.subjectName = valueDes;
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
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.roomId = valueDes;
          break;
        case r'room_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.roomName = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableVersionCurrentSlotDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableVersionCurrentSlotDtoBuilder();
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
