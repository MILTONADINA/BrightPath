//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/room_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'generate_seating_dto.g.dart';

/// GenerateSeatingDto
///
/// Properties:
/// * [examTimetableEntryId] - Exam timetable entry ID
/// * [studentIds] - Student IDs to seat (1–2000)
/// * [rooms] - Rooms to allocate students to (1–500)
@BuiltValue()
abstract class GenerateSeatingDto
    implements Built<GenerateSeatingDto, GenerateSeatingDtoBuilder> {
  /// Exam timetable entry ID
  @BuiltValueField(wireName: r'exam_timetable_entry_id')
  String get examTimetableEntryId;

  /// Student IDs to seat (1–2000)
  @BuiltValueField(wireName: r'student_ids')
  BuiltList<String> get studentIds;

  /// Rooms to allocate students to (1–500)
  @BuiltValueField(wireName: r'rooms')
  BuiltList<RoomDto> get rooms;

  GenerateSeatingDto._();

  factory GenerateSeatingDto([void updates(GenerateSeatingDtoBuilder b)]) =
      _$GenerateSeatingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GenerateSeatingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GenerateSeatingDto> get serializer =>
      _$GenerateSeatingDtoSerializer();
}

class _$GenerateSeatingDtoSerializer
    implements PrimitiveSerializer<GenerateSeatingDto> {
  @override
  final Iterable<Type> types = const [GenerateSeatingDto, _$GenerateSeatingDto];

  @override
  final String wireName = r'GenerateSeatingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GenerateSeatingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exam_timetable_entry_id';
    yield serializers.serialize(
      object.examTimetableEntryId,
      specifiedType: const FullType(String),
    );
    yield r'student_ids';
    yield serializers.serialize(
      object.studentIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'rooms';
    yield serializers.serialize(
      object.rooms,
      specifiedType: const FullType(BuiltList, [FullType(RoomDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GenerateSeatingDto object, {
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
    required GenerateSeatingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'exam_timetable_entry_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examTimetableEntryId = valueDes;
          break;
        case r'student_ids':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.studentIds.replace(valueDes);
          break;
        case r'rooms':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RoomDto),
                    ]),
                  )
                  as BuiltList<RoomDto>;
          result.rooms.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GenerateSeatingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GenerateSeatingDtoBuilder();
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
