//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recognition_definition_created_view.g.dart';

/// RecognitionDefinitionCreatedView
///
/// Properties:
/// * [definitionId]
/// * [versionNo]
@BuiltValue()
abstract class RecognitionDefinitionCreatedView
    implements
        Built<
          RecognitionDefinitionCreatedView,
          RecognitionDefinitionCreatedViewBuilder
        > {
  @BuiltValueField(wireName: r'definitionId')
  String get definitionId;

  @BuiltValueField(wireName: r'versionNo')
  int get versionNo;

  RecognitionDefinitionCreatedView._();

  factory RecognitionDefinitionCreatedView([
    void updates(RecognitionDefinitionCreatedViewBuilder b),
  ]) = _$RecognitionDefinitionCreatedView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecognitionDefinitionCreatedViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecognitionDefinitionCreatedView> get serializer =>
      _$RecognitionDefinitionCreatedViewSerializer();
}

class _$RecognitionDefinitionCreatedViewSerializer
    implements PrimitiveSerializer<RecognitionDefinitionCreatedView> {
  @override
  final Iterable<Type> types = const [
    RecognitionDefinitionCreatedView,
    _$RecognitionDefinitionCreatedView,
  ];

  @override
  final String wireName = r'RecognitionDefinitionCreatedView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecognitionDefinitionCreatedView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'definitionId';
    yield serializers.serialize(
      object.definitionId,
      specifiedType: const FullType(String),
    );
    yield r'versionNo';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecognitionDefinitionCreatedView object, {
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
    required RecognitionDefinitionCreatedViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'definitionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.definitionId = valueDes;
          break;
        case r'versionNo':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.versionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecognitionDefinitionCreatedView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecognitionDefinitionCreatedViewBuilder();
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
