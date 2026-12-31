//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_definition_draft_created_view.g.dart';

/// ParticipationDefinitionDraftCreatedView
///
/// Properties:
/// * [draftId]
@BuiltValue()
abstract class ParticipationDefinitionDraftCreatedView
    implements
        Built<ParticipationDefinitionDraftCreatedView,
            ParticipationDefinitionDraftCreatedViewBuilder> {
  @BuiltValueField(wireName: r'draftId')
  String get draftId;

  ParticipationDefinitionDraftCreatedView._();

  factory ParticipationDefinitionDraftCreatedView(
          [void updates(ParticipationDefinitionDraftCreatedViewBuilder b)]) =
      _$ParticipationDefinitionDraftCreatedView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipationDefinitionDraftCreatedViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationDefinitionDraftCreatedView> get serializer =>
      _$ParticipationDefinitionDraftCreatedViewSerializer();
}

class _$ParticipationDefinitionDraftCreatedViewSerializer
    implements PrimitiveSerializer<ParticipationDefinitionDraftCreatedView> {
  @override
  final Iterable<Type> types = const [
    ParticipationDefinitionDraftCreatedView,
    _$ParticipationDefinitionDraftCreatedView
  ];

  @override
  final String wireName = r'ParticipationDefinitionDraftCreatedView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationDefinitionDraftCreatedView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'draftId';
    yield serializers.serialize(
      object.draftId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParticipationDefinitionDraftCreatedView object, {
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
    required ParticipationDefinitionDraftCreatedViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'draftId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParticipationDefinitionDraftCreatedView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipationDefinitionDraftCreatedViewBuilder();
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
