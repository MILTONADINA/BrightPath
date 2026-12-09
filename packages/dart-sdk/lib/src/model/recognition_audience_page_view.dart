//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/recognition_audience_award_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recognition_audience_page_view.g.dart';

/// RecognitionAudiencePageView
///
/// Properties:
/// * [items]
/// * [limit]
/// * [hasMore]
/// * [nextCursor]
@BuiltValue()
abstract class RecognitionAudiencePageView
    implements
        Built<RecognitionAudiencePageView, RecognitionAudiencePageViewBuilder> {
  @BuiltValueField(wireName: r'items')
  BuiltList<RecognitionAudienceAwardView> get items;

  @BuiltValueField(wireName: r'limit')
  int get limit;

  @BuiltValueField(wireName: r'hasMore')
  bool get hasMore;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  RecognitionAudiencePageView._();

  factory RecognitionAudiencePageView([
    void updates(RecognitionAudiencePageViewBuilder b),
  ]) = _$RecognitionAudiencePageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecognitionAudiencePageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecognitionAudiencePageView> get serializer =>
      _$RecognitionAudiencePageViewSerializer();
}

class _$RecognitionAudiencePageViewSerializer
    implements PrimitiveSerializer<RecognitionAudiencePageView> {
  @override
  final Iterable<Type> types = const [
    RecognitionAudiencePageView,
    _$RecognitionAudiencePageView,
  ];

  @override
  final String wireName = r'RecognitionAudiencePageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecognitionAudiencePageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(RecognitionAudienceAwardView),
      ]),
    );
    yield r'limit';
    yield serializers.serialize(
      object.limit,
      specifiedType: const FullType(int),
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
    RecognitionAudiencePageView object, {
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
    required RecognitionAudiencePageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RecognitionAudienceAwardView),
                    ]),
                  )
                  as BuiltList<RecognitionAudienceAwardView>;
          result.items.replace(valueDes);
          break;
        case r'limit':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.limit = valueDes;
          break;
        case r'hasMore':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.hasMore = valueDes;
          break;
        case r'nextCursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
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
  RecognitionAudiencePageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecognitionAudiencePageViewBuilder();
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
