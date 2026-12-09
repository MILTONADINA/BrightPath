//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tertiary_waitlist_position_item_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_waitlist_position_page_view.g.dart';

/// TertiaryWaitlistPositionPageView
///
/// Properties:
/// * [data]
/// * [nextRank] - Pass as `after_rank` for the next page
/// * [serverNow]
@BuiltValue()
abstract class TertiaryWaitlistPositionPageView
    implements
        Built<
          TertiaryWaitlistPositionPageView,
          TertiaryWaitlistPositionPageViewBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TertiaryWaitlistPositionItemView> get data;

  /// Pass as `after_rank` for the next page
  @BuiltValueField(wireName: r'next_rank')
  num? get nextRank;

  @BuiltValueField(wireName: r'server_now')
  DateTime get serverNow;

  TertiaryWaitlistPositionPageView._();

  factory TertiaryWaitlistPositionPageView([
    void updates(TertiaryWaitlistPositionPageViewBuilder b),
  ]) = _$TertiaryWaitlistPositionPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryWaitlistPositionPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryWaitlistPositionPageView> get serializer =>
      _$TertiaryWaitlistPositionPageViewSerializer();
}

class _$TertiaryWaitlistPositionPageViewSerializer
    implements PrimitiveSerializer<TertiaryWaitlistPositionPageView> {
  @override
  final Iterable<Type> types = const [
    TertiaryWaitlistPositionPageView,
    _$TertiaryWaitlistPositionPageView,
  ];

  @override
  final String wireName = r'TertiaryWaitlistPositionPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryWaitlistPositionPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TertiaryWaitlistPositionItemView),
      ]),
    );
    yield r'next_rank';
    yield object.nextRank == null
        ? null
        : serializers.serialize(
            object.nextRank,
            specifiedType: const FullType.nullable(num),
          );
    yield r'server_now';
    yield serializers.serialize(
      object.serverNow,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryWaitlistPositionPageView object, {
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
    required TertiaryWaitlistPositionPageViewBuilder result,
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
                      FullType(TertiaryWaitlistPositionItemView),
                    ]),
                  )
                  as BuiltList<TertiaryWaitlistPositionItemView>;
          result.data.replace(valueDes);
          break;
        case r'next_rank':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.nextRank = valueDes;
          break;
        case r'server_now':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.serverNow = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryWaitlistPositionPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryWaitlistPositionPageViewBuilder();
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
