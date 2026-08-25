//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grade_entry_dto.g.dart';

/// GradeEntryDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [score] - Score obtained
@BuiltValue()
abstract class GradeEntryDto
    implements Built<GradeEntryDto, GradeEntryDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Score obtained
  @BuiltValueField(wireName: r'score')
  num get score;

  GradeEntryDto._();

  factory GradeEntryDto([void updates(GradeEntryDtoBuilder b)]) =
      _$GradeEntryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradeEntryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradeEntryDto> get serializer =>
      _$GradeEntryDtoSerializer();
}

class _$GradeEntryDtoSerializer implements PrimitiveSerializer<GradeEntryDto> {
  @override
  final Iterable<Type> types = const [GradeEntryDto, _$GradeEntryDto];

  @override
  final String wireName = r'GradeEntryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradeEntryDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'score';
    yield serializers.serialize(
      object.score,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradeEntryDto object, {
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
    required GradeEntryDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'score':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.score = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradeEntryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradeEntryDtoBuilder();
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
