//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/assessment_roster_student_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assessment_roster_response_dto.g.dart';

/// AssessmentRosterResponseDto
///
/// Properties:
/// * [students]
/// * [hasMore]
/// * [nextCursor] - Cursor for the next page, or null on the final page
@BuiltValue()
abstract class AssessmentRosterResponseDto
    implements
        Built<AssessmentRosterResponseDto, AssessmentRosterResponseDtoBuilder> {
  @BuiltValueField(wireName: r'students')
  BuiltList<AssessmentRosterStudentDto> get students;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  /// Cursor for the next page, or null on the final page
  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  AssessmentRosterResponseDto._();

  factory AssessmentRosterResponseDto([
    void updates(AssessmentRosterResponseDtoBuilder b),
  ]) = _$AssessmentRosterResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssessmentRosterResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssessmentRosterResponseDto> get serializer =>
      _$AssessmentRosterResponseDtoSerializer();
}

class _$AssessmentRosterResponseDtoSerializer
    implements PrimitiveSerializer<AssessmentRosterResponseDto> {
  @override
  final Iterable<Type> types = const [
    AssessmentRosterResponseDto,
    _$AssessmentRosterResponseDto,
  ];

  @override
  final String wireName = r'AssessmentRosterResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssessmentRosterResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(BuiltList, [
        FullType(AssessmentRosterStudentDto),
      ]),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    if (object.nextCursor != null) {
      yield r'nextCursor';
      yield serializers.serialize(
        object.nextCursor,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssessmentRosterResponseDto object, {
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
    required AssessmentRosterResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'students':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssessmentRosterStudentDto),
                    ]),
                  )
                  as BuiltList<AssessmentRosterStudentDto>;
          result.students.replace(valueDes);
          break;
        case r'hasMore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        case r'nextCursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssessmentRosterResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssessmentRosterResponseDtoBuilder();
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
