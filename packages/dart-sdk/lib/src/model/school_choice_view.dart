//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_choice_view.g.dart';

/// SchoolChoiceView
///
/// Properties:
/// * [id]
/// * [name]
/// * [cohortKey]
@BuiltValue()
abstract class SchoolChoiceView
    implements Built<SchoolChoiceView, SchoolChoiceViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'cohort_key')
  String? get cohortKey;

  SchoolChoiceView._();

  factory SchoolChoiceView([void updates(SchoolChoiceViewBuilder b)]) =
      _$SchoolChoiceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolChoiceViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolChoiceView> get serializer =>
      _$SchoolChoiceViewSerializer();
}

class _$SchoolChoiceViewSerializer
    implements PrimitiveSerializer<SchoolChoiceView> {
  @override
  final Iterable<Type> types = const [SchoolChoiceView, _$SchoolChoiceView];

  @override
  final String wireName = r'SchoolChoiceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolChoiceView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.cohortKey != null) {
      yield r'cohort_key';
      yield serializers.serialize(
        object.cohortKey,
        specifiedType: const FullType.nullable(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SchoolChoiceView object, {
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
    required SchoolChoiceViewBuilder result,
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
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'cohort_key':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.cohortKey = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SchoolChoiceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolChoiceViewBuilder();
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
