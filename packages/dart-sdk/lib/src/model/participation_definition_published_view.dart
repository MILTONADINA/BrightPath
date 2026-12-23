//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_definition_published_view.g.dart';

/// ParticipationDefinitionPublishedView
///
/// Properties:
/// * [definitionId]
/// * [versionNo]
@BuiltValue()
abstract class ParticipationDefinitionPublishedView
    implements
        Built<ParticipationDefinitionPublishedView,
            ParticipationDefinitionPublishedViewBuilder> {
  @BuiltValueField(wireName: r'definitionId')
  String get definitionId;

  @BuiltValueField(wireName: r'versionNo')
  num get versionNo;

  ParticipationDefinitionPublishedView._();

  factory ParticipationDefinitionPublishedView(
          [void updates(ParticipationDefinitionPublishedViewBuilder b)]) =
      _$ParticipationDefinitionPublishedView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipationDefinitionPublishedViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationDefinitionPublishedView> get serializer =>
      _$ParticipationDefinitionPublishedViewSerializer();
}

class _$ParticipationDefinitionPublishedViewSerializer
    implements PrimitiveSerializer<ParticipationDefinitionPublishedView> {
  @override
  final Iterable<Type> types = const [
    ParticipationDefinitionPublishedView,
    _$ParticipationDefinitionPublishedView
  ];

  @override
  final String wireName = r'ParticipationDefinitionPublishedView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationDefinitionPublishedView object, {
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
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParticipationDefinitionPublishedView object, {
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
    required ParticipationDefinitionPublishedViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'definitionId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.definitionId = valueDes;
          break;
        case r'versionNo':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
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
  ParticipationDefinitionPublishedView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipationDefinitionPublishedViewBuilder();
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
