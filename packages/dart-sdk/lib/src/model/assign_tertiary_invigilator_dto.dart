//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_tertiary_invigilator_dto.g.dart';

/// AssignTertiaryInvigilatorDto
///
/// Properties:
/// * [tertiaryExamTimetableId] - Tertiary exam timetable slot
/// * [staffId] - Staff member
/// * [examVenueId] - Exam venue
@BuiltValue()
abstract class AssignTertiaryInvigilatorDto
    implements
        Built<
          AssignTertiaryInvigilatorDto,
          AssignTertiaryInvigilatorDtoBuilder
        > {
  /// Tertiary exam timetable slot
  @BuiltValueField(wireName: r'tertiary_exam_timetable_id')
  String get tertiaryExamTimetableId;

  /// Staff member
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  /// Exam venue
  @BuiltValueField(wireName: r'exam_venue_id')
  String? get examVenueId;

  AssignTertiaryInvigilatorDto._();

  factory AssignTertiaryInvigilatorDto([
    void updates(AssignTertiaryInvigilatorDtoBuilder b),
  ]) = _$AssignTertiaryInvigilatorDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignTertiaryInvigilatorDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignTertiaryInvigilatorDto> get serializer =>
      _$AssignTertiaryInvigilatorDtoSerializer();
}

class _$AssignTertiaryInvigilatorDtoSerializer
    implements PrimitiveSerializer<AssignTertiaryInvigilatorDto> {
  @override
  final Iterable<Type> types = const [
    AssignTertiaryInvigilatorDto,
    _$AssignTertiaryInvigilatorDto,
  ];

  @override
  final String wireName = r'AssignTertiaryInvigilatorDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignTertiaryInvigilatorDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tertiary_exam_timetable_id';
    yield serializers.serialize(
      object.tertiaryExamTimetableId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    if (object.examVenueId != null) {
      yield r'exam_venue_id';
      yield serializers.serialize(
        object.examVenueId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignTertiaryInvigilatorDto object, {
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
    required AssignTertiaryInvigilatorDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tertiary_exam_timetable_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tertiaryExamTimetableId = valueDes;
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
        case r'exam_venue_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examVenueId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignTertiaryInvigilatorDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignTertiaryInvigilatorDtoBuilder();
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
