//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_definition_page_meta_view.g.dart';

/// ParticipationDefinitionPageMetaView
///
/// Properties:
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class ParticipationDefinitionPageMetaView
    implements
        Built<ParticipationDefinitionPageMetaView,
            ParticipationDefinitionPageMetaViewBuilder> {
  @BuiltValueField(wireName: r'limit')
  num get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  ParticipationDefinitionPageMetaView._();

  factory ParticipationDefinitionPageMetaView(
          [void updates(ParticipationDefinitionPageMetaViewBuilder b)]) =
      _$ParticipationDefinitionPageMetaView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipationDefinitionPageMetaViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationDefinitionPageMetaView> get serializer =>
      _$ParticipationDefinitionPageMetaViewSerializer();
}

class _$ParticipationDefinitionPageMetaViewSerializer
    implements PrimitiveSerializer<ParticipationDefinitionPageMetaView> {
  @override
  final Iterable<Type> types = const [
    ParticipationDefinitionPageMetaView,
    _$ParticipationDefinitionPageMetaView
  ];

  @override
  final String wireName = r'ParticipationDefinitionPageMetaView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationDefinitionPageMetaView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(num),
    );
    yield r'hasMore';
    yield serializers.serialize(
      object.hasMore,
      specifiedType: const FullType(bool),
    );
    yield r'nextCursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParticipationDefinitionPageMetaView object, {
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
    required ParticipationDefinitionPageMetaViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.hasMore = valueDes;
          break;
        case r'nextCursor':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParticipationDefinitionPageMetaView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipationDefinitionPageMetaViewBuilder();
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
