//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'sync_dataset_preload_collections_dto.g.dart';

/// SyncDatasetPreloadCollectionsDto
///
/// Properties:
/// * [students]
/// * [classes]
/// * [subjects]
/// * [attendance]
/// * [messages]
@BuiltValue()
abstract class SyncDatasetPreloadCollectionsDto
    implements
        Built<
          SyncDatasetPreloadCollectionsDto,
          SyncDatasetPreloadCollectionsDtoBuilder
        > {
  @BuiltValueField(wireName: r'students')
  BuiltList<JsonObject> get students;

  @BuiltValueField(wireName: r'classes')
  BuiltList<JsonObject> get classes;

  @BuiltValueField(wireName: r'subjects')
  BuiltList<JsonObject> get subjects;

  @BuiltValueField(wireName: r'attendance')
  BuiltList<JsonObject> get attendance;

  @BuiltValueField(wireName: r'messages')
  BuiltList<JsonObject> get messages;

  SyncDatasetPreloadCollectionsDto._();

  factory SyncDatasetPreloadCollectionsDto([
    void updates(SyncDatasetPreloadCollectionsDtoBuilder b),
  ]) = _$SyncDatasetPreloadCollectionsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SyncDatasetPreloadCollectionsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SyncDatasetPreloadCollectionsDto> get serializer =>
      _$SyncDatasetPreloadCollectionsDtoSerializer();
}

class _$SyncDatasetPreloadCollectionsDtoSerializer
    implements PrimitiveSerializer<SyncDatasetPreloadCollectionsDto> {
  @override
  final Iterable<Type> types = const [
    SyncDatasetPreloadCollectionsDto,
    _$SyncDatasetPreloadCollectionsDto,
  ];

  @override
  final String wireName = r'SyncDatasetPreloadCollectionsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SyncDatasetPreloadCollectionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'classes';
    yield serializers.serialize(
      object.classes,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'subjects';
    yield serializers.serialize(
      object.subjects,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'attendance';
    yield serializers.serialize(
      object.attendance,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'messages';
    yield serializers.serialize(
      object.messages,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SyncDatasetPreloadCollectionsDto object, {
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
    required SyncDatasetPreloadCollectionsDtoBuilder result,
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
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.students.replace(valueDes);
          break;
        case r'classes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.classes.replace(valueDes);
          break;
        case r'subjects':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.subjects.replace(valueDes);
          break;
        case r'attendance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.attendance.replace(valueDes);
          break;
        case r'messages':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(JsonObject),
                    ]),
                  )
                  as BuiltList<JsonObject>;
          result.messages.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SyncDatasetPreloadCollectionsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SyncDatasetPreloadCollectionsDtoBuilder();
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
