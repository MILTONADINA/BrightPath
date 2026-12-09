//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/student_record_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_transcript_page_dto.g.dart';

/// StudentTranscriptPageDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class StudentTranscriptPageDto
    implements
        Built<StudentTranscriptPageDto, StudentTranscriptPageDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<BuiltMap<String, JsonObject?>> get data;

  @BuiltValueField(wireName: r'meta')
  StudentRecordPageMetaDto get meta;

  StudentTranscriptPageDto._();

  factory StudentTranscriptPageDto([
    void updates(StudentTranscriptPageDtoBuilder b),
  ]) = _$StudentTranscriptPageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentTranscriptPageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentTranscriptPageDto> get serializer =>
      _$StudentTranscriptPageDtoSerializer();
}

class _$StudentTranscriptPageDtoSerializer
    implements PrimitiveSerializer<StudentTranscriptPageDto> {
  @override
  final Iterable<Type> types = const [
    StudentTranscriptPageDto,
    _$StudentTranscriptPageDto,
  ];

  @override
  final String wireName = r'StudentTranscriptPageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentTranscriptPageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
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
    StudentTranscriptPageDto object, {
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
    required StudentTranscriptPageDtoBuilder result,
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
                      FullType(BuiltMap, [
                        FullType(String),
                        FullType.nullable(JsonObject),
                      ]),
                    ]),
                  )
                  as BuiltList<BuiltMap<String, JsonObject?>>;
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
  StudentTranscriptPageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentTranscriptPageDtoBuilder();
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
