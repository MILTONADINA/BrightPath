//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_governed_request_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_governed_request_page_view.g.dart';

/// TvetGovernedRequestPageView
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class TvetGovernedRequestPageView
    implements
        Built<TvetGovernedRequestPageView, TvetGovernedRequestPageViewBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<TvetGovernedRequestView> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  TvetGovernedRequestPageView._();

  factory TvetGovernedRequestPageView(
          [void updates(TvetGovernedRequestPageViewBuilder b)]) =
      _$TvetGovernedRequestPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetGovernedRequestPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetGovernedRequestPageView> get serializer =>
      _$TvetGovernedRequestPageViewSerializer();
}

class _$TvetGovernedRequestPageViewSerializer
    implements PrimitiveSerializer<TvetGovernedRequestPageView> {
  @override
  final Iterable<Type> types = const [
    TvetGovernedRequestPageView,
    _$TvetGovernedRequestPageView
  ];

  @override
  final String wireName = r'TvetGovernedRequestPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetGovernedRequestPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType:
          const FullType(BuiltList, [FullType(TvetGovernedRequestView)]),
    );
    yield r'next_cursor';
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
    TvetGovernedRequestPageView object, {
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
    required TvetGovernedRequestPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(TvetGovernedRequestView)]),
          ) as BuiltList<TvetGovernedRequestView>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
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
  TvetGovernedRequestPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetGovernedRequestPageViewBuilder();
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
