//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_classroom_dto.g.dart';

/// SyncClassroomDto
///
/// Properties:
/// * [courses] - Courses fetched from the Google Classroom API
@BuiltValue()
abstract class SyncClassroomDto
    implements Built<SyncClassroomDto, SyncClassroomDtoBuilder> {
  /// Courses fetched from the Google Classroom API
  @BuiltValueField(wireName: r'courses')
  BuiltList<JsonObject>? get courses;

  SyncClassroomDto._();

  factory SyncClassroomDto([void updates(SyncClassroomDtoBuilder b)]) =
      _$SyncClassroomDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncClassroomDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncClassroomDto> get serializer =>
      _$SyncClassroomDtoSerializer();
}

class _$SyncClassroomDtoSerializer
    implements PrimitiveSerializer<SyncClassroomDto> {
  @override
  final Iterable<Type> types = const [SyncClassroomDto, _$SyncClassroomDto];

  @override
  final String wireName = r'SyncClassroomDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncClassroomDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.courses != null) {
      yield r'courses';
      yield serializers.serialize(
        object.courses,
        specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncClassroomDto object, {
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
    required SyncClassroomDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'courses':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.courses.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncClassroomDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncClassroomDtoBuilder();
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
