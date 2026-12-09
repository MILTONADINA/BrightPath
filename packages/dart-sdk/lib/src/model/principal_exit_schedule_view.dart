//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/principal_exit_fence_row_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_exit_schedule_view.g.dart';

/// PrincipalExitScheduleView
///
/// Properties:
/// * [fence]
/// * [due] - Whether the boundary is reached
/// * [items] - Work-item state by kind; empty until the fence is due
@BuiltValue()
abstract class PrincipalExitScheduleView
    implements
        Built<PrincipalExitScheduleView, PrincipalExitScheduleViewBuilder> {
  @BuiltValueField(wireName: r'fence')
  PrincipalExitFenceRowView get fence;

  /// Whether the boundary is reached
  @BuiltValueField(wireName: r'due')
  bool get due;

  /// Work-item state by kind; empty until the fence is due
  @BuiltValueField(wireName: r'items')
  BuiltMap<String, String> get items;

  PrincipalExitScheduleView._();

  factory PrincipalExitScheduleView([
    void updates(PrincipalExitScheduleViewBuilder b),
  ]) = _$PrincipalExitScheduleView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrincipalExitScheduleViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalExitScheduleView> get serializer =>
      _$PrincipalExitScheduleViewSerializer();
}

class _$PrincipalExitScheduleViewSerializer
    implements PrimitiveSerializer<PrincipalExitScheduleView> {
  @override
  final Iterable<Type> types = const [
    PrincipalExitScheduleView,
    _$PrincipalExitScheduleView,
  ];

  @override
  final String wireName = r'PrincipalExitScheduleView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalExitScheduleView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'fence';
    yield serializers.serialize(
      object.fence,
      specifiedType: const FullType(PrincipalExitFenceRowView),
    );
    yield r'due';
    yield serializers.serialize(
      object.due,
      specifiedType: const FullType(bool),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType(String),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrincipalExitScheduleView object, {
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
    required PrincipalExitScheduleViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'fence':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(PrincipalExitFenceRowView),
                  )
                  as PrincipalExitFenceRowView;
          result.fence.replace(valueDes);
          break;
        case r'due':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.due = valueDes;
          break;
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType(String),
                    ]),
                  )
                  as BuiltMap<String, String>;
          result.items.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrincipalExitScheduleView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalExitScheduleViewBuilder();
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
