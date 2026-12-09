//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'verify_grades_dto.g.dart';

/// VerifyGradesDto
///
/// Properties:
/// * [gradeIds] - List of grade IDs to verify (1..500)
@BuiltValue()
abstract class VerifyGradesDto
    implements Built<VerifyGradesDto, VerifyGradesDtoBuilder> {
  /// List of grade IDs to verify (1..500)
  @BuiltValueField(wireName: r'gradeIds')
  BuiltList<String> get gradeIds;

  VerifyGradesDto._();

  factory VerifyGradesDto([void updates(VerifyGradesDtoBuilder b)]) =
      _$VerifyGradesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VerifyGradesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VerifyGradesDto> get serializer =>
      _$VerifyGradesDtoSerializer();
}

class _$VerifyGradesDtoSerializer
    implements PrimitiveSerializer<VerifyGradesDto> {
  @override
  final Iterable<Type> types = const [VerifyGradesDto, _$VerifyGradesDto];

  @override
  final String wireName = r'VerifyGradesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VerifyGradesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'gradeIds';
    yield serializers.serialize(
      object.gradeIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    VerifyGradesDto object, {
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
    required VerifyGradesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'gradeIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.gradeIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VerifyGradesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VerifyGradesDtoBuilder();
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
