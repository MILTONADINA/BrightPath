//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/student_record_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/student_achievement_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_achievement_page_dto.g.dart';

/// StudentAchievementPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class StudentAchievementPageDto
    implements
        Built<StudentAchievementPageDto, StudentAchievementPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<StudentAchievementResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  StudentRecordPageMetaDto get meta;

  StudentAchievementPageDto._();

  factory StudentAchievementPageDto([
    void updates(StudentAchievementPageDtoBuilder b),
  ]) = _$StudentAchievementPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentAchievementPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentAchievementPageDto> get serializer =>
      _$StudentAchievementPageDtoSerializer();
}

class _$StudentAchievementPageDtoSerializer
    implements PrimitiveSerializer<StudentAchievementPageDto> {
  @override
  final Iterable<Type> types = const [
    StudentAchievementPageDto,
    _$StudentAchievementPageDto,
  ];

  @override
  final String wireName = r'StudentAchievementPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentAchievementPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(StudentAchievementResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(StudentRecordPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentAchievementPageDto object, {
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
    required StudentAchievementPageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StudentAchievementResponseDto),
                    ]),
                  )
                  as BuiltList<StudentAchievementResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(StudentRecordPageMetaDto),
                  )
                  as StudentRecordPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentAchievementPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentAchievementPageDtoBuilder();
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
