//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/trip_assignment_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_student_response_dto.g.dart';

/// AssignStudentResponseDto
///
/// Properties:
/// * [assignment] - Present for a trip seat (tripId given)
/// * [replayed] - Trip seat only: true when the first result is returned again
/// * [id] - Route assignment only: the created assignment id
@BuiltValue()
abstract class AssignStudentResponseDto
    implements
        Built<AssignStudentResponseDto, AssignStudentResponseDtoBuilder> {
  /// Present for a trip seat (tripId given)
  @BuiltValueField(wireName: r'assignment')
  TripAssignmentViewDto? get assignment;

  /// Trip seat only: true when the first result is returned again
  @BuiltValueField(wireName: r'replayed')
  bool? get replayed;

  /// Route assignment only: the created assignment id
  @BuiltValueField(wireName: r'id')
  String? get id;

  AssignStudentResponseDto._();

  factory AssignStudentResponseDto([
    void updates(AssignStudentResponseDtoBuilder b),
  ]) = _$AssignStudentResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignStudentResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignStudentResponseDto> get serializer =>
      _$AssignStudentResponseDtoSerializer();
}

class _$AssignStudentResponseDtoSerializer
    implements PrimitiveSerializer<AssignStudentResponseDto> {
  @override
  final Iterable<Type> types = const [
    AssignStudentResponseDto,
    _$AssignStudentResponseDto,
  ];

  @override
  final String wireName = r'AssignStudentResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignStudentResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.assignment != null) {
      yield r'assignment';
      yield serializers.serialize(
        object.assignment,
        specifiedType: const FullType(TripAssignmentViewDto),
      );
    }
    if (object.replayed != null) {
      yield r'replayed';
      yield serializers.serialize(
        object.replayed,
        specifiedType: const FullType(bool),
      );
    }
    if (object.id != null) {
      yield r'id';
      yield serializers.serialize(
        object.id,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignStudentResponseDto object, {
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
    required AssignStudentResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assignment':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(TripAssignmentViewDto),
          ) as TripAssignmentViewDto;
          result.assignment.replace(valueDes);
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignStudentResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignStudentResponseDtoBuilder();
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
