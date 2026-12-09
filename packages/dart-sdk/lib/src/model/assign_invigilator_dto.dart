//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_invigilator_dto.g.dart';

/// AssignInvigilatorDto
///
/// Properties:
/// * [examTimetableEntryId] - Exam timetable entry ID
/// * [staffId] - Staff member ID
/// * [room] - Room assignment
/// * [role] - Role (chief, assistant, relief)
/// * [notes] - Additional notes
@BuiltValue()
abstract class AssignInvigilatorDto
    implements Built<AssignInvigilatorDto, AssignInvigilatorDtoBuilder> {
  /// Exam timetable entry ID
  @BuiltValueField(wireName: r'exam_timetable_entry_id')
  String get examTimetableEntryId;

  /// Staff member ID
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  /// Room assignment
  @BuiltValueField(wireName: r'room')
  String get room;

  /// Role (chief, assistant, relief)
  @BuiltValueField(wireName: r'role')
  String? get role;

  /// Additional notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  AssignInvigilatorDto._();

  factory AssignInvigilatorDto([void updates(AssignInvigilatorDtoBuilder b)]) =
      _$AssignInvigilatorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignInvigilatorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignInvigilatorDto> get serializer =>
      _$AssignInvigilatorDtoSerializer();
}

class _$AssignInvigilatorDtoSerializer
    implements PrimitiveSerializer<AssignInvigilatorDto> {
  @override
  final Iterable<Type> types = const [
    AssignInvigilatorDto,
    _$AssignInvigilatorDto,
  ];

  @override
  final String wireName = r'AssignInvigilatorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignInvigilatorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'exam_timetable_entry_id';
    yield serializers.serialize(
      object.examTimetableEntryId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'room';
    yield serializers.serialize(
      object.room,
      specifiedType: const FullType(String),
    );
    if (object.role != null) {
      yield r'role';
      yield serializers.serialize(
        object.role,
        specifiedType: const FullType(String),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignInvigilatorDto object, {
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
    required AssignInvigilatorDtoBuilder result,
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
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'room':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.room = valueDes;
          break;
        case r'role':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.role = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignInvigilatorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignInvigilatorDtoBuilder();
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
