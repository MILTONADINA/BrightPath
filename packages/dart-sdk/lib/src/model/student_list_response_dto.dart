//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/student_list_meta_response_dto.dart';
import 'package:brightpath_api/src/model/student_list_item_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_list_response_dto.g.dart';

/// StudentListResponseDto
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class StudentListResponseDto
    implements Built<StudentListResponseDto, StudentListResponseDtoBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  BuiltList<StudentListItemResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  StudentListMetaResponseDto get meta;

  StudentListResponseDto._();

  factory StudentListResponseDto([
    void updates(StudentListResponseDtoBuilder b),
  ]) = _$StudentListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentListResponseDto> get serializer =>
      _$StudentListResponseDtoSerializer();
}

class _$StudentListResponseDtoSerializer
    implements PrimitiveSerializer<StudentListResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentListResponseDto,
    _$StudentListResponseDto,
  ];

  @override
  final String wireName = r'StudentListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(StudentListItemResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(StudentListMetaResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentListResponseDto object, {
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
    required StudentListResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(StudentListItemResponseDto),
                    ]),
                  )
                  as BuiltList<StudentListItemResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(StudentListMetaResponseDto),
                  )
                  as StudentListMetaResponseDto;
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
  StudentListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentListResponseDtoBuilder();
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
