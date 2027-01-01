//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'guard_round_school_view.g.dart';

/// GuardRoundSchoolView
///
/// Properties:
/// * [id]
/// * [name]
@BuiltValue()
abstract class GuardRoundSchoolView
    implements Built<GuardRoundSchoolView, GuardRoundSchoolViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  GuardRoundSchoolView._();

  factory GuardRoundSchoolView([void updates(GuardRoundSchoolViewBuilder b)]) =
      _$GuardRoundSchoolView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GuardRoundSchoolViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GuardRoundSchoolView> get serializer =>
      _$GuardRoundSchoolViewSerializer();
}

class _$GuardRoundSchoolViewSerializer
    implements PrimitiveSerializer<GuardRoundSchoolView> {
  @override
  final Iterable<Type> types = const [
    GuardRoundSchoolView,
    _$GuardRoundSchoolView
  ];

  @override
  final String wireName = r'GuardRoundSchoolView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GuardRoundSchoolView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GuardRoundSchoolView object, {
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
    required GuardRoundSchoolViewBuilder result,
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
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GuardRoundSchoolView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GuardRoundSchoolViewBuilder();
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
