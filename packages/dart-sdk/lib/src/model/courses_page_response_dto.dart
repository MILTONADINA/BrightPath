//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/courses_page_meta_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'courses_page_response_dto.g.dart';

/// CoursesPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class CoursesPageResponseDto
    implements Built<CoursesPageResponseDto, CoursesPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<BuiltMap<String, JsonObject?>> get data;

  @BuiltValueField(wireName: r'meta')
  CoursesPageMetaDto get meta;

  CoursesPageResponseDto._();

  factory CoursesPageResponseDto([
    void updates(CoursesPageResponseDtoBuilder b),
  ]) = _$CoursesPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CoursesPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CoursesPageResponseDto> get serializer =>
      _$CoursesPageResponseDtoSerializer();
}

class _$CoursesPageResponseDtoSerializer
    implements PrimitiveSerializer<CoursesPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    CoursesPageResponseDto,
    _$CoursesPageResponseDto,
  ];

  @override
  final String wireName = r'CoursesPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CoursesPageResponseDto object, {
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
      specifiedType: const FullType(CoursesPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CoursesPageResponseDto object, {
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
    required CoursesPageResponseDtoBuilder result,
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
                    specifiedType: const FullType(CoursesPageMetaDto),
                  )
                  as CoursesPageMetaDto;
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
  CoursesPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CoursesPageResponseDtoBuilder();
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
