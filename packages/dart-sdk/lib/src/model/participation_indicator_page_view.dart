//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/participation_indicator_row_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'participation_indicator_page_view.g.dart';

/// ParticipationIndicatorPageView
///
/// Properties:
/// * [rows]
/// * [nextCursor]
@BuiltValue()
abstract class ParticipationIndicatorPageView
    implements
        Built<
          ParticipationIndicatorPageView,
          ParticipationIndicatorPageViewBuilder
        > {
  @BuiltValueField(wireName: r'rows')
  BuiltList<ParticipationIndicatorRowView> get rows;

  @BuiltValueField(wireName: r'nextCursor')
  String? get nextCursor;

  ParticipationIndicatorPageView._();

  factory ParticipationIndicatorPageView([
    void updates(ParticipationIndicatorPageViewBuilder b),
  ]) = _$ParticipationIndicatorPageView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParticipationIndicatorPageViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParticipationIndicatorPageView> get serializer =>
      _$ParticipationIndicatorPageViewSerializer();
}

class _$ParticipationIndicatorPageViewSerializer
    implements PrimitiveSerializer<ParticipationIndicatorPageView> {
  @override
  final Iterable<Type> types = const [
    ParticipationIndicatorPageView,
    _$ParticipationIndicatorPageView,
  ];

  @override
  final String wireName = r'ParticipationIndicatorPageView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParticipationIndicatorPageView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'rows';
    yield serializers.serialize(
      object.rows,
      specifiedType: const FullType(BuiltList, [
        FullType(ParticipationIndicatorRowView),
      ]),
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
    ParticipationIndicatorPageView object, {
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
    required ParticipationIndicatorPageViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'rows':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(ParticipationIndicatorRowView),
                    ]),
                  )
                  as BuiltList<ParticipationIndicatorRowView>;
          result.rows.replace(valueDes);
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
  ParticipationIndicatorPageView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParticipationIndicatorPageViewBuilder();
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
