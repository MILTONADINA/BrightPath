//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/retention_policy_version_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'retention_policy_in_force_view.g.dart';

/// RetentionPolicyInForceView
///
/// Properties:
/// * [available]
/// * [policy]
@BuiltValue()
abstract class RetentionPolicyInForceView
    implements
        Built<RetentionPolicyInForceView, RetentionPolicyInForceViewBuilder> {
  @BuiltValueField(wireName: r'available')
  bool get available;

  @BuiltValueField(wireName: r'policy')
  RetentionPolicyVersionView? get policy;

  RetentionPolicyInForceView._();

  factory RetentionPolicyInForceView(
          [void updates(RetentionPolicyInForceViewBuilder b)]) =
      _$RetentionPolicyInForceView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RetentionPolicyInForceViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RetentionPolicyInForceView> get serializer =>
      _$RetentionPolicyInForceViewSerializer();
}

class _$RetentionPolicyInForceViewSerializer
    implements PrimitiveSerializer<RetentionPolicyInForceView> {
  @override
  final Iterable<Type> types = const [
    RetentionPolicyInForceView,
    _$RetentionPolicyInForceView
  ];

  @override
  final String wireName = r'RetentionPolicyInForceView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RetentionPolicyInForceView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'available';
    yield serializers.serialize(
      object.available,
      specifiedType: const FullType(bool),
    );
    yield r'policy';
    yield object.policy == null
        ? null
        : serializers.serialize(
            object.policy,
            specifiedType: const FullType.nullable(RetentionPolicyVersionView),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    RetentionPolicyInForceView object, {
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
    required RetentionPolicyInForceViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'available':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.available = valueDes;
          break;
        case r'policy':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(RetentionPolicyVersionView),
          ) as RetentionPolicyVersionView?;
          if (valueDes == null) continue;
          result.policy.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RetentionPolicyInForceView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RetentionPolicyInForceViewBuilder();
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
