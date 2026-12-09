//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_student_counts_dto.g.dart';

/// ClassStudentCountsDto
///
/// Properties:
/// * [classIds] - Class section IDs to count enrolled students for
@BuiltValue()
abstract class ClassStudentCountsDto
    implements Built<ClassStudentCountsDto, ClassStudentCountsDtoBuilder> {
  /// Class section IDs to count enrolled students for
  @BuiltValueField(wireName: r'classIds')
  BuiltList<String> get classIds;

  ClassStudentCountsDto._();

  factory ClassStudentCountsDto([
    void updates(ClassStudentCountsDtoBuilder b),
  ]) = _$ClassStudentCountsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassStudentCountsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassStudentCountsDto> get serializer =>
      _$ClassStudentCountsDtoSerializer();
}

class _$ClassStudentCountsDtoSerializer
    implements PrimitiveSerializer<ClassStudentCountsDto> {
  @override
  final Iterable<Type> types = const [
    ClassStudentCountsDto,
    _$ClassStudentCountsDto,
  ];

  @override
  final String wireName = r'ClassStudentCountsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassStudentCountsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'classIds';
    yield serializers.serialize(
      object.classIds,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassStudentCountsDto object, {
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
    required ClassStudentCountsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'classIds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.classIds.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClassStudentCountsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassStudentCountsDtoBuilder();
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
