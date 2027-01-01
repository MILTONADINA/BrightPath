//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'active_assignment_view.g.dart';

/// ActiveAssignmentView
///
/// Properties:
/// * [id]
/// * [role]
@BuiltValue()
abstract class ActiveAssignmentView
    implements Built<ActiveAssignmentView, ActiveAssignmentViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'role')
  String get role;

  ActiveAssignmentView._();

  factory ActiveAssignmentView([void updates(ActiveAssignmentViewBuilder b)]) =
      _$ActiveAssignmentView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActiveAssignmentViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActiveAssignmentView> get serializer =>
      _$ActiveAssignmentViewSerializer();
}

class _$ActiveAssignmentViewSerializer
    implements PrimitiveSerializer<ActiveAssignmentView> {
  @override
  final Iterable<Type> types = const [
    ActiveAssignmentView,
    _$ActiveAssignmentView
  ];

  @override
  final String wireName = r'ActiveAssignmentView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActiveAssignmentView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'role';
    yield serializers.serialize(
      object.role,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActiveAssignmentView object, {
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
    required ActiveAssignmentViewBuilder result,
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
        case r'role':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.role = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActiveAssignmentView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActiveAssignmentViewBuilder();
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
