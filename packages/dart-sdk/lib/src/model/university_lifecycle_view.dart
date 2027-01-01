//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_lifecycle_view.g.dart';

/// UniversityLifecycleView
///
/// Properties:
/// * [id]
/// * [family]
/// * [version]
/// * [state]
/// * [values]
@BuiltValue()
abstract class UniversityLifecycleView
    implements Built<UniversityLifecycleView, UniversityLifecycleViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'family')
  String get family;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'values')
  BuiltMap<String, JsonObject?> get values;

  UniversityLifecycleView._();

  factory UniversityLifecycleView(
          [void updates(UniversityLifecycleViewBuilder b)]) =
      _$UniversityLifecycleView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityLifecycleViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityLifecycleView> get serializer =>
      _$UniversityLifecycleViewSerializer();
}

class _$UniversityLifecycleViewSerializer
    implements PrimitiveSerializer<UniversityLifecycleView> {
  @override
  final Iterable<Type> types = const [
    UniversityLifecycleView,
    _$UniversityLifecycleView
  ];

  @override
  final String wireName = r'UniversityLifecycleView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityLifecycleView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'family';
    yield serializers.serialize(
      object.family,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'values';
    yield serializers.serialize(
      object.values,
      specifiedType: const FullType(
          BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityLifecycleView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required UniversityLifecycleViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'family':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.family = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.state = valueDes;
          break;
        case r'values':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          ) as BuiltMap<String, JsonObject?>;
          result.values.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityLifecycleView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityLifecycleViewBuilder();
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
