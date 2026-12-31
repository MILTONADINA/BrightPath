//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'diet_limit_view.g.dart';

/// DietLimitView
///
/// Properties:
/// * [id]
/// * [learnerId]
/// * [dietLimit]
/// * [declaredAt]
/// * [withdrawnAt]
/// * [declaredByMe]
@BuiltValue()
abstract class DietLimitView
    implements Built<DietLimitView, DietLimitViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'diet_limit')
  String get dietLimit;

  @BuiltValueField(wireName: r'declared_at')
  DateTime get declaredAt;

  @BuiltValueField(wireName: r'withdrawn_at')
  DateTime? get withdrawnAt;

  @BuiltValueField(wireName: r'declared_by_me')
  bool get declaredByMe;

  DietLimitView._();

  factory DietLimitView([void updates(DietLimitViewBuilder b)]) =
      _$DietLimitView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DietLimitViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DietLimitView> get serializer =>
      _$DietLimitViewSerializer();
}

class _$DietLimitViewSerializer implements PrimitiveSerializer<DietLimitView> {
  @override
  final Iterable<Type> types = const [DietLimitView, _$DietLimitView];

  @override
  final String wireName = r'DietLimitView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DietLimitView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'diet_limit';
    yield serializers.serialize(
      object.dietLimit,
      specifiedType: const FullType(String),
    );
    yield r'declared_at';
    yield serializers.serialize(
      object.declaredAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'withdrawn_at';
    yield object.withdrawnAt == null
        ? null
        : serializers.serialize(
            object.withdrawnAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'declared_by_me';
    yield serializers.serialize(
      object.declaredByMe,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DietLimitView object, {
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
    required DietLimitViewBuilder result,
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
        case r'learner_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.learnerId = valueDes;
          break;
        case r'diet_limit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.dietLimit = valueDes;
          break;
        case r'declared_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.declaredAt = valueDes;
          break;
        case r'withdrawn_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.withdrawnAt = valueDes;
          break;
        case r'declared_by_me':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.declaredByMe = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DietLimitView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DietLimitViewBuilder();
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
